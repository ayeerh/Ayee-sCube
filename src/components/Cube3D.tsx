import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { cubieNormalToFaceletIndex, parseMove } from '../cube/cubeMath';
import { COLORS, type CubeColor, type CubeFacelets, type FaceKey } from '../cube/types';
import { STUDIO_THEMES, type StudioThemeOption } from '../theme/studioTheme';
import {
  buildSkinTextureMap,
  hasAnySkin,
  type CubeSkinState,
} from '../cube/skinTexture';
import { useI18n } from '../i18n/LanguageContext';
import { playCubeAxisSound } from '../cube/audio';
import { UI_TRANSITION_MS } from '../hooks/useSmoothTransition';

export type CubeAnimateCameraMode = 'tutorial' | 'speed' | 'none';

export interface Cube3DHandle {
  /** Animate a single move notation (e.g. "R", "U'", "F2"). Resolves when settled. */
  animateMove: (
    notation: string,
    durationMs?: number,
    cameraMode?: CubeAnimateCameraMode | boolean,
  ) => Promise<void>;
  /** Smoothly orbit camera on a sphere to frame a specific face in 3/4 POV (or snap immediately). */
  focusFace: (face: FaceKey, immediate?: boolean) => void;
  /** Smoothly orbit camera to the opposite 3/4 back view showing Yellow (D), Blue (B), and Orange (L). */
  focusBack: () => void;
  /** Smoothly reset camera to default three-quarter studio view. */
  resetCamera: () => void;
  /** Cancel any in-flight animation and snap visuals straight to current facelets and sticker IDs. */
  snapToState: (facelets: CubeFacelets, stickerIds?: number[]) => void;
}

interface Cube3DProps {
  facelets: CubeFacelets;
  /** Highlight a directional 3D turn arrow on this upcoming move (e.g. "R", "U'", "F2"). */
  previewMove?: string | null;
  /** Optional initial face to frame immediately on mount instead of default recenter. */
  initialFace?: FaceKey | null;
  /** Whether changing previewMove should automatically orbit the camera to that face. */
  autoFocusPreview?: boolean;
  /** Optional click handler when user taps a sticker in 3D view. */
  onStickerClick?: (index: number) => void;
  /** Render crisp W/Y/G/B/R/O letters on tiles? (Optional accessibility setting) */
  showLetters?: boolean;
  /** Active studio background theme synced with UI selector. */
  theme?: StudioThemeOption;
  /** Optional remapped hex colors sampled from the user's real physical cube. */
  colorOverrides?: Partial<Record<CubeColor, string>>;
  /** Permutation array (length 54) tracking which home sticker ID sits at each current facelet index so photo tiles move with pieces. */
  stickerIds?: number[];
  /** Optional photo skin configuration for Front (U/F/R), Back (D/B/L), and per-face uploads. */
  skin?: CubeSkinState;
  /** Enable 3D directional lighting, shadows & surface shading (false = pure flat true colors with zero specular mixing). */
  lighting3D?: boolean;
  /** Enable direct touch/mouse drag on cube faces to lock camera & turn slices manually. */
  allowSliceDrag?: boolean;
  /** Called synchronously when user starts dragging a face (e.g. pause autoplay). */
  onSliceDragStart?: (face: FaceKey) => void;
  /** Called once per magnetic detent notch crossed while turning a slice. */
  onSliceDetent?: () => void;
  /**
   * Called on pointer release with the candidate move notation.
   * Return `{ accept: false }` to recoil back to 0° (e.g. wrong move in Solve Guide).
   * Return `{ accept: true, overrideTurns?: 1 | -1 | 2 }` to snap smoothly and commit.
   */
  onSliceTurnDecision?: (notation: string) => { accept: boolean; overrideTurns?: 1 | -1 | 2 } | void;
  /** Called after the drag snap animation completes with the final committed move notation. */
  onSliceTurnCommit?: (notation: string) => void;
  /** Notifies UI when camera locks onto a face during manual drag/turn. */
  onLockStateChange?: (state: { mode: 'idle' | 'locked' | 'turning'; face: FaceKey | null }) => void;
  /** Render as a compact transparent non-orbiting mini control cube (for Solve Guide Prev/Next controls). */
  mini?: boolean;
  /** Optional top UI height (px) overlapping the stage so cube smoothly centers below top HUD without WebGL resize. */
  topObscuredPx?: number;
  /** Optional bottom UI height (px) overlapping the stage so cube smoothly centers in visible area without WebGL resize. */
  bottomObscuredPx?: number;
  /** Optional right sidebar width (px) overlapping the stage so cube smoothly centers in visible area without WebGL resize. */
  rightObscuredPx?: number;
  /** Play distinct whole-cube axis rotation sound effect when rotating the cube in 3D space. */
  soundEnabled?: boolean;
  /** Class name for sizing wrapper. */
  className?: string;
}

const CUBIE_STEP = 1.03;
const CUBIE_SIZE = 0.985;
const TILE_OFFSET = 0.494;
const TILE_SIZE = 0.84;
const DEFAULT_CAM_POS = new THREE.Vector3(8.0, 6.0, 8.9);
const DEFAULT_CAM_RADIUS = DEFAULT_CAM_POS.length();
const MINI_CAM_RADIUS = 8.6;
const DEFAULT_CAM_DIR = DEFAULT_CAM_POS.clone().normalize();
const BACK_CAM_DIR = DEFAULT_CAM_DIR.clone().negate();
const BASE_MIN_DISTANCE = 7.2;
const BASE_MAX_DISTANCE = 24;
const UP_AXIS = new THREE.Vector3(0, 1, 0);
const FALLBACK_AXIS = new THREE.Vector3(1, 0, 0);
const ORIGIN = new THREE.Vector3(0, 0, 0);

/** Compute a comfortable camera distance so the cube fits cleanly on phones, tablets, and short viewports. */
function getViewportScale(width: number, height: number): number {
  const aspect = width / Math.max(height, 1);
  const aspectFactor =
    aspect >= 1.08 ? 1.0 : THREE.MathUtils.clamp(1.12 / Math.max(aspect, 0.45), 1.0, 2.0);
  const shortFactor =
    height < 360 ? THREE.MathUtils.clamp(360 / Math.max(height, 220), 1.0, 1.22) : 1.0;
  return aspectFactor * shortFactor;
}

// Unit direction vectors positioning the camera in a clear 3/4 POV directly facing each face
// (dot(dir, faceNormal) >= 0.88 so the turning face dominates the frame while showing side depth).
const FACE_VIEW_DIRS: Record<FaceKey, THREE.Vector3> = {
  F: new THREE.Vector3(0.26, 0.34, 0.90).normalize(),
  B: new THREE.Vector3(-0.26, 0.34, -0.90).normalize(),
  R: new THREE.Vector3(0.90, 0.34, 0.26).normalize(),
  L: new THREE.Vector3(-0.90, 0.34, 0.26).normalize(),
  U: new THREE.Vector3(0.22, 0.88, 0.42).normalize(),
  D: new THREE.Vector3(0.22, -0.88, 0.42).normalize(),
};

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _vec3A = new THREE.Vector3();
const _lightRight = new THREE.Vector3();
const _lightUp = new THREE.Vector3();
const _quatA = new THREE.Quaternion();
const _camStartDir = new THREE.Vector3();
const _camGoalDir = new THREE.Vector3();
const _speedGoalDir = new THREE.Vector3();
const _camStartTarget = new THREE.Vector3();
const _camAxis = new THREE.Vector3();
const _dragCurDir = new THREE.Vector3();

function createRoundedTileGeometry(size: number, radius: number, depth: number): THREE.ExtrudeGeometry {
  const half = size / 2;
  const r = Math.min(radius, half * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-half + r, -half);
  shape.lineTo(half - r, -half);
  shape.quadraticCurveTo(half, -half, half, -half + r);
  shape.lineTo(half, half - r);
  shape.quadraticCurveTo(half, half, half - r, half);
  shape.lineTo(-half + r, half);
  shape.quadraticCurveTo(-half, half, -half, half - r);
  shape.lineTo(-half, -half + r);
  shape.quadraticCurveTo(-half, -half, -half + r, -half);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.018,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.center();
  // Normalize UVs across [0, 1] x [0, 1] so sliced photo textures wrap each rounded tile edge-to-edge without tiling or offset
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  if (bb) {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const minX = bb.min.x;
    const minY = bb.min.y;
    const spanX = Math.max(1e-6, bb.max.x - bb.min.x);
    const spanY = Math.max(1e-6, bb.max.y - bb.min.y);
    for (let i = 0; i < pos.count; i++) {
      const u = (pos.getX(i) - minX) / spanX;
      const v = (pos.getY(i) - minY) / spanY;
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
  }
  return geo;
}

function createContactShadowTexture(isDark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 120);
  if (isDark) {
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
    grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.28)');
    grad.addColorStop(0.8, 'rgba(0, 0, 0, 0.08)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    grad.addColorStop(0, 'rgba(17, 24, 39, 0.24)');
    grad.addColorStop(0.45, 'rgba(17, 24, 39, 0.12)');
    grad.addColorStop(0.8, 'rgba(17, 24, 39, 0.03)');
    grad.addColorStop(1, 'rgba(17, 24, 39, 0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLetterTexture(letter: string, bgHex: string, textHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = textHex;
  ctx.font = '600 44px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 64, 66);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getMoveAxisAndAngle(face: FaceKey, turns: 1 | -1 | 2): {
  axis: 'x' | 'y' | 'z';
  layer: number;
  axisVec: THREE.Vector3;
  angle: number;
} {
  // Exact right-hand-rule axes verified against cubeMath.ts ADJACENT_CYCLES
  let axis: 'x' | 'y' | 'z';
  let layer: number;
  let cwSign: number;
  switch (face) {
    case 'U':
      axis = 'y'; layer = 1; cwSign = -1; break;
    case 'D':
      axis = 'y'; layer = -1; cwSign = 1; break;
    case 'R':
      axis = 'x'; layer = 1; cwSign = -1; break;
    case 'L':
      axis = 'x'; layer = -1; cwSign = 1; break;
    case 'F':
      axis = 'z'; layer = 1; cwSign = -1; break;
    case 'B':
      axis = 'z'; layer = -1; cwSign = 1; break;
  }
  const axisVec =
    axis === 'x'
      ? new THREE.Vector3(1, 0, 0)
      : axis === 'y'
      ? new THREE.Vector3(0, 1, 0)
      : new THREE.Vector3(0, 0, 1);
  const angle = cwSign * turns * (Math.PI / 2);
  return { axis, layer, axisVec, angle };
}

function sliceToFace(axis: 'x' | 'y' | 'z', layer: number): { face: FaceKey; cwSign: number } | null {
  if (axis === 'y' && layer === 1) return { face: 'U', cwSign: -1 };
  if (axis === 'y' && layer === -1) return { face: 'D', cwSign: 1 };
  if (axis === 'x' && layer === 1) return { face: 'R', cwSign: -1 };
  if (axis === 'x' && layer === -1) return { face: 'L', cwSign: 1 };
  if (axis === 'z' && layer === 1) return { face: 'F', cwSign: -1 };
  if (axis === 'z' && layer === -1) return { face: 'B', cwSign: 1 };
  return null;
}

function faceKeyToNormal(face: FaceKey): THREE.Vector3 {
  switch (face) {
    case 'U': return new THREE.Vector3(0, 1, 0);
    case 'D': return new THREE.Vector3(0, -1, 0);
    case 'R': return new THREE.Vector3(1, 0, 0);
    case 'L': return new THREE.Vector3(-1, 0, 0);
    case 'F': return new THREE.Vector3(0, 0, 1);
    case 'B': return new THREE.Vector3(0, 0, -1);
  }
}

function buildMoveNotation(face: FaceKey, turns: 1 | -1 | 2): string {
  if (turns === 2) return `${face}2`;
  return turns === -1 ? `${face}'` : face;
}

/**
 * Continuous C0 magnetic detent curve: firm lock feel right at 0°, ±90°, ±180°,
 * silky free glide between notches, and zero jump at ±45° midpoints.
 */
function applyMagneticDetent(rawAngle: number): number {
  const step = Math.PI / 2;
  const nearest = Math.round(rawAngle / step) * step;
  const d = rawAngle - nearest;
  const u = d / (Math.PI / 4);
  return nearest + d - Math.sign(u) * (Math.PI / 4) * 0.14 * Math.sin(Math.abs(u) * Math.PI);
}

function projectToScreen(
  worldPt: THREE.Vector3,
  camera: THREE.Camera,
  rect: DOMRect,
): { x: number; y: number } {
  _vec3A.copy(worldPt).project(camera);
  return {
    x: rect.left + (_vec3A.x * 0.5 + 0.5) * rect.width,
    y: rect.top + (-_vec3A.y * 0.5 + 0.5) * rect.height,
  };
}

function buildMoveArrowGroup(notation: string, lighting3D = true): THREE.Group | null {
  const parsed = parseMove(notation);
  if (!parsed) return null;
  const { face, turns } = parsed;
  const { axis, layer, angle } = getMoveAxisAndAngle(face, turns);

  const group = new THREE.Group();
  const radius = 0.92;
  const arcSpan = turns === 2 ? Math.PI * 1.45 : Math.PI * 0.85;
  const dir = angle > 0 ? 1 : -1;

  // Build arc in XY plane, then orient to face normal
  const startAngle = -dir * (arcSpan / 2);
  const points: THREE.Vector3[] = [];
  const segments = 32;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const theta = startAngle + dir * arcSpan * t;
    points.push(new THREE.Vector3(Math.cos(theta) * radius, Math.sin(theta) * radius, 0));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const tubeGeo = new THREE.TubeGeometry(curve, 28, 0.048, 12, false);
  const mat = lighting3D
    ? new THREE.MeshStandardMaterial({
        color: 0x1e40af,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.28,
        roughness: 0.25,
        metalness: 0.15,
        transparent: true,
        opacity: 0.92,
      })
    : new THREE.MeshBasicMaterial({
        color: 0x2563eb,
        transparent: true,
        opacity: 0.94,
        toneMapped: false,
      });
  const tube = new THREE.Mesh(tubeGeo, mat);
  group.add(tube);

  // Arrowhead cone at the end of the arc
  const endPos = points[points.length - 1];
  const prevPos = points[points.length - 2];
  const tangent = endPos.clone().sub(prevPos).normalize();
  const coneGeo = new THREE.ConeGeometry(0.115, 0.28, 16);
  const cone = new THREE.Mesh(coneGeo, mat);
  cone.position.copy(endPos);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
  group.add(cone);

  // Position arrow slightly above the rotating face plane
  const dist = CUBIE_STEP * 1.56;
  if (axis === 'z') {
    group.position.set(0, 0, layer * dist);
    // In XY plane +Z is normal, rotation around +Z matches `dir`
  } else if (axis === 'x') {
    group.position.set(layer * dist, 0, 0);
    // Map local +Z to +X via rotateY(+PI/2)
    group.rotation.y = Math.PI / 2;
  } else {
    group.position.set(0, layer * dist, 0);
    // Map local +Z to +Y via rotateX(-PI/2)
    group.rotation.x = -Math.PI / 2;
  }

  return group;
}

const AXIS_RING_RADIUS = CUBIE_STEP * 2.24;
const COMMIT_ANGLE_RAD = 0.58; // ~33° crisp commit threshold shared by visuals & release snap
const DOUBLE_ANGLE_RAD = 2.24; // ~128° double-turn commit threshold

// Cohesive palette tuned for contrast over all 6 cube colors (zero green/blue clash)
const TOUCH_COLOR_NEUTRAL = 0xe2e8f0; // crisp pearl silver while touching / inside cancel zone
const TOUCH_COLOR_COMMIT = 0xf5c451;  // warm champagne gold when ready / matching guide
const TOUCH_COLOR_WARN = 0xfb7185;    // soft rose coral when diverging from guide
const TOUCH_COLOR_RAIL = 0x0b0f19;    // hairline smoked backing for contrast on light stickers

const _targetColorTmp = new THREE.Color();

interface TouchCompassState {
  group: THREE.Group;
  frameMat: THREE.ShaderMaterial;
  rippleMesh: THREE.Mesh;
  rippleMat: THREE.MeshBasicMaterial;
  centerRingMat: THREE.ShaderMaterial | null;
  elapsed: number;
}

interface DragVisualState {
  group: THREE.Group;
  ringShader: THREE.ShaderMaterial;
  auraShader: THREE.ShaderMaterial;
  knobPivot: THREE.Group;
  knobHaloMat: THREE.MeshBasicMaterial;
  dirArrowGroup: THREE.Group;
  arcShader: THREE.ShaderMaterial;
  tipMat: THREE.MeshBasicMaterial;
  baseAngle: number;
  lastDir: number;
  targetColorHex: number;
  currentColor: THREE.Color;
  targetCommit: number;
  currentCommit: number;
  flowPhase: number;
}

const FLOW_COMMON_GLSL = /* glsl */ `
  float cometTrail(float u, float head, float dir, float tailLen) {
    float behind = fract((head - u) * dir);
    float tail = exp(-behind / max(tailLen, 0.001)) * smoothstep(1.0, 0.96, behind);
    float lead = exp(-(1.0 - behind) / 0.018) * step(0.88, behind);
    return max(tail, lead);
  }
  float circDist(float a, float b) {
    float d = abs(fract(a) - fract(b));
    return min(d, 1.0 - d);
  }
`;

function createCompassRingShader(colorHex: number, pulses = 1): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uPulses: { value: pulses },
    },
    vertexShader: /* glsl */ `
      varying vec2 vLocal;
      void main() {
        vLocal = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uPulses;
      varying vec2 vLocal;
      ${FLOW_COMMON_GLSL}
      void main() {
        float ang = fract(atan(vLocal.y, vLocal.x) / 6.2831853 + 1.0);
        float glint = cometTrail(ang, uTime * 0.52, 1.0, 0.14);
        if (uPulses > 1.5) {
          glint = max(glint, cometTrail(ang, uTime * 0.52 + 0.5, 1.0, 0.14));
        }
        float baseAlpha = 0.34;
        float alpha = clamp(baseAlpha + glint * 0.62, 0.0, 0.96);
        vec3 col = mix(uColor, vec3(1.0), glint * 0.65);
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function createFlowTrackShader(colorHex: number, isAura: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uFlow: { value: 0 },
      uKnobPhase: { value: 0 },
      uDir: { value: 1 },
      uCommit: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFlow;
      uniform float uKnobPhase;
      uniform float uDir;
      uniform float uCommit;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      ${FLOW_COMMON_GLSL}
      void main() {
        float u = vUv.x;
        // Two smooth traveling light comets flowing along the locked rotation direction
        float c1 = cometTrail(u, uFlow, uDir, mix(0.11, 0.17, uCommit));
        float c2 = cometTrail(u, uFlow + 0.5, uDir, mix(0.09, 0.14, uCommit));
        float stream = max(c1, c2 * 0.85);

        // Localized touch radiance centered on the moving grab bead
        float nearKnob = exp(-pow(circDist(u, uKnobPhase) / 0.075, 2.0));

        // Seamless view-facing core falloff so the outer glow halo never shows a tube seam
        float facing = abs(dot(normalize(vNormalView), normalize(-vViewPos)));
        float tubeProfile = ${isAura ? 'pow(max(facing, 0.0), 1.9)' : '1.0'};

        float base = ${isAura ? '0.03 + uCommit * 0.06' : '0.28 + uCommit * 0.18'};
        float intensity = clamp(base + stream * ${isAura ? '0.58' : '0.72'} + nearKnob * ${isAura ? '0.62' : '0.45'}, 0.0, 1.0);
        float alpha = intensity * tubeProfile;

        vec3 hotColor = mix(uColor, vec3(1.0, 0.985, 0.94), clamp(stream * 0.62 + nearKnob * 0.58, 0.0, 0.88));
        gl_FragColor = vec4(hotColor, alpha);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: isAura ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

function createFlowArcShader(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uFlow: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFlow;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        // Light continuously races from the bead (vUv.x=0) out to the arrowhead tip (vUv.x=1)
        float pulse = exp(-pow(fract(vUv.x - uFlow * 1.45) - 0.18, 2.0) / 0.032);
        float tipBoost = smoothstep(0.15, 0.95, vUv.x);
        float alpha = clamp(0.32 + tipBoost * 0.42 + pulse * 0.52, 0.0, 0.96);
        vec3 col = mix(uColor, vec3(1.0, 0.99, 0.95), clamp(pulse * 0.72 + tipBoost * 0.25, 0.0, 0.9));
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
}

/**
 * Builds the immediate touch/press compass right over the touched sticker showing
 * a thin flowing light frame, a subtle touch ripple, and valid outer-slice arrows.
 */
function buildTouchCompassGroup(
  hitCubie: CubieEntry,
  hitNormal: THREE.Vector3,
  validDirs: THREE.Vector3[],
  isCenterSticker: boolean,
): TouchCompassState {
  const group = new THREE.Group();
  const pos = new THREE.Vector3(
    hitCubie.homeCoords.x * CUBIE_STEP + hitNormal.x * (TILE_OFFSET + 0.045),
    hitCubie.homeCoords.y * CUBIE_STEP + hitNormal.y * (TILE_OFFSET + 0.045),
    hitCubie.homeCoords.z * CUBIE_STEP + hitNormal.z * (TILE_OFFSET + 0.045),
  );
  group.position.copy(pos);
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), hitNormal);

  // Smoked hairline backing under the sticker ring for readability on white stickers
  const backGeo = new THREE.RingGeometry(0.322, 0.376, 48);
  const backMat = new THREE.MeshBasicMaterial({
    color: TOUCH_COLOR_RAIL,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const back = new THREE.Mesh(backGeo, backMat);
  back.renderOrder = 19;
  group.add(back);

  // Thin flowing light ring around the touched sticker
  const frameGeo = new THREE.RingGeometry(0.335, 0.365, 48);
  const frameMat = createCompassRingShader(TOUCH_COLOR_NEUTRAL, 1);
  const frame = new THREE.Mesh(frameGeo, frameMat);
  frame.renderOrder = 20;
  group.add(frame);

  // Initial soft expanding ripple ring on touch
  const rippleGeo = new THREE.RingGeometry(0.31, 0.342, 48);
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const rippleMesh = new THREE.Mesh(rippleGeo, rippleMat);
  rippleMesh.renderOrder = 18;
  group.add(rippleMesh);

  // Fine center grip pearl dot
  const dotGeo = new THREE.CircleGeometry(0.052, 20);
  const dotMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.94,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const dot = new THREE.Mesh(dotGeo, dotMat);
  dot.renderOrder = 21;
  group.add(dot);

  if (isCenterSticker && validDirs.length === 0) {
    // Center sticker: ultra-thin flowing circular twist track with two delicate tips
    const cBackGeo = new THREE.RingGeometry(0.605, 0.665, 64);
    const cBack = new THREE.Mesh(cBackGeo, backMat.clone());
    cBack.renderOrder = 18;
    group.add(cBack);

    const ringGeo = new THREE.RingGeometry(0.62, 0.65, 64);
    const centerRingMat = createCompassRingShader(TOUCH_COLOR_NEUTRAL, 2);
    const ring = new THREE.Mesh(ringGeo, centerRingMat);
    ring.renderOrder = 20;
    group.add(ring);

    const coneGeo = new THREE.ConeGeometry(0.068, 0.16, 14);
    for (const side of [1, -1]) {
      const cone = new THREE.Mesh(coneGeo, dotMat);
      cone.position.set(side * 0.635, 0, 0.01);
      cone.rotation.z = side > 0 ? Math.PI : 0;
      cone.renderOrder = 22;
      group.add(cone);
    }
    return { group, frameMat, rippleMesh, rippleMat, centerRingMat, elapsed: 0 };
  }

  // Transform world tangent vectors into the sticker's local XY plane
  const invQuat = group.quaternion.clone().invert();
  const arrowMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.92,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const outlineMat = new THREE.MeshBasicMaterial({
    color: TOUCH_COLOR_RAIL,
    transparent: true,
    opacity: 0.48,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });

  for (const worldDir of validDirs) {
    const localDir = worldDir.clone().applyQuaternion(invQuat).normalize();
    const angle = Math.atan2(localDir.y, localDir.x);

    const arrowWrap = new THREE.Group();
    arrowWrap.rotation.z = angle;

    const shaftBack = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.072, 0.012), outlineMat);
    shaftBack.position.set(0.54, 0, 0);
    shaftBack.renderOrder = 19;
    arrowWrap.add(shaftBack);

    const coneBack = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.19, 14), outlineMat);
    coneBack.position.set(0.73, 0, 0);
    coneBack.rotation.z = -Math.PI / 2;
    coneBack.renderOrder = 19;
    arrowWrap.add(coneBack);

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.036, 0.018), arrowMat);
    shaft.position.set(0.54, 0, 0.008);
    shaft.renderOrder = 22;
    arrowWrap.add(shaft);

    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.155, 14), arrowMat);
    cone.position.set(0.73, 0, 0.008);
    cone.rotation.z = -Math.PI / 2;
    cone.renderOrder = 22;
    arrowWrap.add(cone);

    group.add(arrowWrap);
  }

  return { group, frameMat, rippleMesh, rippleMat, centerRingMat: null, elapsed: 0 };
}

function updateTouchCompass(state: TouchCompassState, dt: number) {
  state.elapsed += dt;
  state.frameMat.uniforms.uTime.value = state.elapsed;
  if (state.centerRingMat) {
    state.centerRingMat.uniforms.uTime.value = state.elapsed;
  }
  const rippleT = Math.min(1, state.elapsed / 0.58);
  const eased = 1 - Math.pow(1 - rippleT, 3);
  const scale = 1 + eased * 1.15;
  state.rippleMesh.scale.set(scale, scale, 1);
  state.rippleMat.opacity = (1 - rippleT) * 0.58;
  state.rippleMesh.visible = rippleT < 1;
}

/**
 * Builds the sleek, razor-thin locked-axis orbital track with flowing light pulses,
 * a refined grab bead, and a luminous directional filament arrow.
 */
function buildDragGuideState(
  axis: 'x' | 'y' | 'z',
  layer: number,
  hitPointLocal: THREE.Vector3,
): DragVisualState {
  const group = new THREE.Group();

  // Orient local XY plane perpendicular to the rotation axis (+Z local = axisVec)
  if (axis === 'z') {
    group.position.set(0, 0, layer * CUBIE_STEP);
  } else if (axis === 'x') {
    group.position.set(layer * CUBIE_STEP, 0, 0);
    group.rotation.y = Math.PI / 2;
  } else {
    group.position.set(0, layer * CUBIE_STEP, 0);
    group.rotation.x = -Math.PI / 2;
  }

  // Determine bead starting angle on the ring closest to the touched sticker
  const invQuat = group.quaternion.clone().invert();
  const localHit = hitPointLocal.clone().sub(group.position).applyQuaternion(invQuat);
  const baseAngle = Math.atan2(localHit.y, localHit.x);

  // Hairline dark contrast rail so the thin ring reads over white/yellow stickers
  const railGeo = new THREE.TorusGeometry(AXIS_RING_RADIUS, 0.017, 10, 96);
  const railMat = new THREE.MeshBasicMaterial({
    color: TOUCH_COLOR_RAIL,
    transparent: true,
    opacity: 0.28,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const rail = new THREE.Mesh(railGeo, railMat);
  rail.renderOrder = 17;
  group.add(rail);

  // Sleek luminous flowing core filament
  const ringGeo = new THREE.TorusGeometry(AXIS_RING_RADIUS, 0.011, 12, 96);
  const ringShader = createFlowTrackShader(TOUCH_COLOR_NEUTRAL, false);
  const ring = new THREE.Mesh(ringGeo, ringShader);
  ring.renderOrder = 18;
  group.add(ring);

  // Soft additive flowing aura sheath (invisible except around the traveling light pulses & bead)
  const auraGeo = new THREE.TorusGeometry(AXIS_RING_RADIUS, 0.03, 10, 96);
  const auraShader = createFlowTrackShader(TOUCH_COLOR_NEUTRAL, true);
  const aura = new THREE.Mesh(auraGeo, auraShader);
  aura.renderOrder = 19;
  group.add(aura);

  // Refined grab bead & flowing directional filament riding around the locked ring
  const knobPivot = new THREE.Group();
  knobPivot.rotation.z = baseAngle;

  const knobHaloMat = new THREE.MeshBasicMaterial({
    color: TOUCH_COLOR_NEUTRAL,
    transparent: true,
    opacity: 0.36,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const knobHalo = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 16), knobHaloMat);
  knobHalo.position.set(AXIS_RING_RADIUS, 0, 0);
  knobHalo.renderOrder = 22;
  knobPivot.add(knobHalo);

  const knobCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.062, 16, 16),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  knobCore.position.set(AXIS_RING_RADIUS, 0, 0);
  knobCore.renderOrder = 23;
  knobPivot.add(knobCore);

  // Sleek curved directional filament + crisp arrowhead with light racing toward the tip
  const dirArrowGroup = new THREE.Group();
  const arcShader = createFlowArcShader(TOUCH_COLOR_NEUTRAL);
  const arcPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const theta = (i / 16) * 0.56;
    arcPts.push(new THREE.Vector3(Math.cos(theta) * AXIS_RING_RADIUS, Math.sin(theta) * AXIS_RING_RADIUS, 0));
  }
  const arcCurve = new THREE.CatmullRomCurve3(arcPts);
  const arcTube = new THREE.Mesh(new THREE.TubeGeometry(arcCurve, 20, 0.019, 10, false), arcShader);
  arcTube.renderOrder = 21;
  dirArrowGroup.add(arcTube);

  const tipMat = new THREE.MeshBasicMaterial({
    color: TOUCH_COLOR_NEUTRAL,
    transparent: true,
    opacity: 0.95,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const tipPos = arcPts[arcPts.length - 1];
  const prevPos = arcPts[arcPts.length - 2];
  const tipTan = tipPos.clone().sub(prevPos).normalize();
  const tipCone = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.18, 16), tipMat);
  tipCone.position.copy(tipPos);
  tipCone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tipTan);
  tipCone.renderOrder = 22;
  dirArrowGroup.add(tipCone);

  knobPivot.add(dirArrowGroup);
  group.add(knobPivot);

  return {
    group,
    ringShader,
    auraShader,
    knobPivot,
    knobHaloMat,
    dirArrowGroup,
    arcShader,
    tipMat,
    baseAngle,
    lastDir: 1,
    targetColorHex: TOUCH_COLOR_NEUTRAL,
    currentColor: new THREE.Color(TOUCH_COLOR_NEUTRAL),
    targetCommit: 0,
    currentCommit: 0,
    flowPhase: 0,
  };
}

function updateDragGuideState(
  state: DragVisualState,
  angle: number,
  colorHex: number,
  isCommitted: boolean,
) {
  const fullAngle = state.baseAngle + angle;
  state.knobPivot.rotation.z = fullAngle;
  const knobPhase = ((fullAngle / (Math.PI * 2)) % 1 + 1) % 1;
  state.ringShader.uniforms.uKnobPhase.value = knobPhase;
  state.auraShader.uniforms.uKnobPhase.value = knobPhase;

  const dir = angle >= 0 ? 1 : -1;
  if (dir !== state.lastDir) {
    state.lastDir = dir;
    state.dirArrowGroup.scale.y = dir;
    state.ringShader.uniforms.uDir.value = dir;
    state.auraShader.uniforms.uDir.value = dir;
  }
  state.targetColorHex = colorHex;
  state.targetCommit = isCommitted ? 1 : 0;
  state.dirArrowGroup.visible = Math.abs(angle) > 0.025;
}

function tickDragGuide(state: DragVisualState, dt: number) {
  state.currentCommit = THREE.MathUtils.damp(state.currentCommit, state.targetCommit, 10, dt);
  _targetColorTmp.setHex(state.targetColorHex);
  state.currentColor.lerp(_targetColorTmp, 1 - Math.exp(-12 * dt));

  const speed = 0.42 + state.currentCommit * 0.24;
  state.flowPhase = (state.flowPhase + dt * speed * state.lastDir + 10) % 1;

  state.ringShader.uniforms.uFlow.value = state.flowPhase;
  state.auraShader.uniforms.uFlow.value = state.flowPhase;
  state.arcShader.uniforms.uFlow.value = (state.arcShader.uniforms.uFlow.value + dt * 0.72) % 1;

  state.ringShader.uniforms.uCommit.value = state.currentCommit;
  state.auraShader.uniforms.uCommit.value = state.currentCommit;

  state.ringShader.uniforms.uColor.value.copy(state.currentColor);
  state.auraShader.uniforms.uColor.value.copy(state.currentColor);
  state.arcShader.uniforms.uColor.value.copy(state.currentColor);
  state.knobHaloMat.color.copy(state.currentColor);
  state.knobHaloMat.opacity = 0.34 + state.currentCommit * 0.2 + Math.sin(performance.now() * 0.008) * 0.05;
  state.tipMat.color.copy(state.currentColor);
}

interface CubieEntry {
  group: THREE.Group;
  homeCoords: THREE.Vector3;
  stickers: { mesh: THREE.Mesh; faceletIndex: number; localNormal: THREE.Vector3 }[];
}

interface ActiveTurn {
  pivot: THREE.Group;
  cubies: CubieEntry[];
  axisVec: THREE.Vector3;
  startAngle: number;
  targetAngle: number;
  elapsed: number;
  duration: number;
  startPerf?: number;
  magneticSnap?: boolean;
  resolve: () => void;
}

export const Cube3D = React.forwardRef<Cube3DHandle, Cube3DProps>(
  (
    {
      facelets,
      previewMove = null,
      initialFace = null,
      autoFocusPreview = true,
      onStickerClick,
      showLetters = false,
      theme = STUDIO_THEMES.kinetic,
      colorOverrides,
      stickerIds,
      skin,
      lighting3D = true,
      allowSliceDrag = true,
      onSliceDragStart,
      onSliceDetent,
      onSliceTurnDecision,
      onSliceTurnCommit,
      onLockStateChange,
      mini = false,
      topObscuredPx = 0,
      bottomObscuredPx = 0,
      rightObscuredPx = 0,
      soundEnabled = true,
      className = '',
    },
    ref,
  ) => {
    const { t } = useI18n();
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);
    const [dragHud, setDragHud] = useState<{
      mode: 'locked' | 'turning';
      face: FaceKey;
      axisLabel: string;
      notation: string;
      direction: string;
      tone: 'neutral' | 'commit' | 'warn';
      hint: string;
    } | null>(null);
    const lastHudKeyRef = useRef('');

    const miniRef = useRef(mini);
    miniRef.current = mini;
    const faceletsRef = useRef(facelets);
    faceletsRef.current = facelets;
    const previewMoveRef = useRef(previewMove);
    previewMoveRef.current = previewMove;
    const initialFaceRef = useRef(initialFace);
    initialFaceRef.current = initialFace;
    const autoFocusPreviewRef = useRef(autoFocusPreview);
    autoFocusPreviewRef.current = autoFocusPreview;
    const onStickerClickRef = useRef(onStickerClick);
    onStickerClickRef.current = onStickerClick;
    const showLettersRef = useRef(showLetters);
    showLettersRef.current = showLetters;
    const themeRef = useRef(theme);
    themeRef.current = theme;
    const colorOverridesRef = useRef(colorOverrides);
    colorOverridesRef.current = colorOverrides;
    const stickerIdsRef = useRef(stickerIds);
    stickerIdsRef.current = stickerIds;
    const skinRef = useRef(skin);
    skinRef.current = skin;
    const skinTexMapRef = useRef<Map<number, THREE.CanvasTexture>>(new Map());
    const skinVersionRef = useRef(0);
    const lighting3DRef = useRef(lighting3D);
    lighting3DRef.current = lighting3D;
    const allowSliceDragRef = useRef(allowSliceDrag);
    allowSliceDragRef.current = allowSliceDrag;
    const onSliceDragStartRef = useRef(onSliceDragStart);
    onSliceDragStartRef.current = onSliceDragStart;
    const onSliceDetentRef = useRef(onSliceDetent);
    onSliceDetentRef.current = onSliceDetent;
    const onSliceTurnDecisionRef = useRef(onSliceTurnDecision);
    onSliceTurnDecisionRef.current = onSliceTurnDecision;
    const onSliceTurnCommitRef = useRef(onSliceTurnCommit);
    onSliceTurnCommitRef.current = onSliceTurnCommit;
    const onLockStateChangeRef = useRef(onLockStateChange);
    onLockStateChangeRef.current = onLockStateChange;

    const topObscuredRef = useRef(topObscuredPx);
    topObscuredRef.current = topObscuredPx;
    const bottomObscuredRef = useRef(bottomObscuredPx);
    bottomObscuredRef.current = bottomObscuredPx;
    const rightObscuredRef = useRef(rightObscuredPx);
    rightObscuredRef.current = rightObscuredPx;
    const soundEnabledRef = useRef(soundEnabled);
    soundEnabledRef.current = soundEnabled;

    const apiRef = useRef<{
      applyFacelets: (next: CubeFacelets, onlyWhenIdle?: boolean) => void;
      applyTheme: (nextTheme: StudioThemeOption) => void;
      applyLighting: (enabled: boolean) => void;
      replaceSkinTextures: (nextMap: Map<number, THREE.CanvasTexture>) => void;
      getMaxAnisotropy: () => number;
      setPreviewArrow: (move: string | null) => void;
      setViewInsets: (topPx: number, bottomPx: number, rightPx: number, immediate?: boolean) => void;
      animateMove: (
        notation: string,
        durationMs?: number,
        cameraMode?: CubeAnimateCameraMode | boolean,
      ) => Promise<void>;
      focusFace: (face: FaceKey, immediate?: boolean) => void;
      focusBack: () => void;
      resetCamera: () => void;
      snapToState: (next: CubeFacelets, nextStickerIds?: number[]) => void;
    } | null>(null);

    // Sync facelets, sticker IDs, and remapped sticker colors into existing 3D materials without disturbing an in-flight burst turn
    useEffect(() => {
      apiRef.current?.applyFacelets(facelets, true);
    }, [facelets, showLetters, colorOverrides, stickerIds]);

    useEffect(() => {
      if (!mini) {
        apiRef.current?.setViewInsets(topObscuredPx, bottomObscuredPx, rightObscuredPx, false);
      }
    }, [bottomObscuredPx, mini, rightObscuredPx, topObscuredPx]);

    // Rebuild photo skin textures asynchronously whenever the skin configuration changes
    useEffect(() => {
      let cancelled = false;
      if (!skin || !hasAnySkin(skin)) {
        apiRef.current?.replaceSkinTextures(new Map());
        return;
      }
      buildSkinTextureMap(skin, DEFAULT_CAM_DIR, 128)
        .then((nextMap) => {
          if (cancelled || !apiRef.current) {
            nextMap.forEach((tex) => tex.dispose());
            return;
          }
          const maxAniso = apiRef.current.getMaxAnisotropy();
          nextMap.forEach((tex) => {
            tex.anisotropy = maxAniso;
          });
          apiRef.current.replaceSkinTextures(nextMap);
        })
        .catch(() => {
          if (!cancelled) {
            apiRef.current?.replaceSkinTextures(new Map());
          }
        });
      return () => {
        cancelled = true;
      };
    }, [skin]);

    useEffect(() => {
      apiRef.current?.applyTheme(theme);
    }, [theme]);

    useEffect(() => {
      apiRef.current?.applyLighting(lighting3D);
    }, [lighting3D]);

    useEffect(() => {
      apiRef.current?.setPreviewArrow(previewMove ?? null);
    }, [previewMove]);

    useImperativeHandle(ref, () => ({
      animateMove: (
        notation: string,
        durationMs?: number,
        cameraMode?: CubeAnimateCameraMode | boolean,
      ) => {
        if (!apiRef.current) return Promise.resolve();
        return apiRef.current.animateMove(notation, durationMs, cameraMode);
      },
      focusFace: (face: FaceKey, immediate?: boolean) => apiRef.current?.focusFace(face, immediate),
      focusBack: () => apiRef.current?.focusBack(),
      resetCamera: () => apiRef.current?.resetCamera(),
      snapToState: (next: CubeFacelets, nextStickerIds?: number[]) =>
        apiRef.current?.snapToState(next, nextStickerIds),
    }));

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      // Mandatory software-WebGL guard from Three.js skill
      const isSoftwareGl = (() => {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      })();

      const isMini = miniRef.current;
      const baseCamRadius = isMini ? MINI_CAM_RADIUS : DEFAULT_CAM_RADIUS;
      const initialTheme = themeRef.current;
      const scene = new THREE.Scene();
      if (!isMini) {
        scene.background = initialTheme.hasKineticBackdrop
          ? null
          : new THREE.Color(initialTheme.sceneBg);
      }

      let viewW = container.clientWidth || (isMini ? 144 : 640);
      let viewH = container.clientHeight || (isMini ? 144 : 480);
      const computeInsetPull = (w: number, h: number, topPx: number, bottomPx: number, rightPx: number) => {
        if (isMini) return 1.0;
        const visH = Math.max(h - topPx - bottomPx, h * 0.34);
        const visW = Math.max(w - rightPx, w * 0.52);
        const hRatio = Math.sqrt(h / Math.max(visH, 1));
        const wRatio = Math.sqrt(w / Math.max(visW, 1));
        return THREE.MathUtils.clamp(Math.max(hRatio, wRatio), 1.0, 1.56);
      };
      let curInsetTop = isMini ? 0 : topObscuredRef.current;
      let curInsetBottom = isMini ? 0 : bottomObscuredRef.current;
      let curInsetRight = isMini ? 0 : rightObscuredRef.current;
      let curViewX = curInsetRight * 0.5;
      let curViewY = (curInsetBottom - curInsetTop) * 0.5;
      let curInsetScale = computeInsetPull(viewW, viewH, curInsetTop, curInsetBottom, curInsetRight);
      let aspectScale = (isMini ? 1.0 : getViewportScale(viewW, viewH)) * curInsetScale;
      let effectiveDefaultRadius = baseCamRadius * aspectScale;
      const camera = new THREE.PerspectiveCamera(34, viewW / viewH, 0.1, 160);
      camera.position.copy(DEFAULT_CAM_DIR).multiplyScalar(effectiveDefaultRadius);
      camera.lookAt(0, 0, 0);

      const applyProjection = (w: number, h: number) => {
        camera.aspect = w / h;
        if (Math.abs(curViewX) > 0.25 || Math.abs(curViewY) > 0.25) {
          camera.setViewOffset(w, h, curViewX, curViewY, w, h);
        } else {
          camera.clearViewOffset();
        }
        camera.updateProjectionMatrix();
      };
      applyProjection(viewW, viewH);

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      // NoToneMapping preserves exact Rubik's hex hues (eliminates red/orange -> pale salmon desaturation)
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.toneMappingExposure = 1.0;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isMini ? 1.5 : 2));
      renderer.shadowMap.enabled = false;
      renderer.setSize(viewW, viewH);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      if (isMini) {
        renderer.domElement.style.pointerEvents = 'none';
      }
      container.appendChild(renderer.domElement);

      const onLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const onRestored = () => {
        setContextLost(false);
        requestRender();
      };
      renderer.domElement.addEventListener('webglcontextlost', onLost);
      renderer.domElement.addEventListener('webglcontextrestored', onRestored);

      // Camera-anchored 3-point + hemisphere studio rig supplying clean 3D directional geometry;
      // colored sticker shaders convert that light into hue-complimentary illumination per face tile
      const ambient = new THREE.AmbientLight(0xffffff, Math.PI * 0.14);
      scene.add(ambient);

      const hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, Math.PI * 0.28);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xffffff, Math.PI * 0.68);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xffffff, Math.PI * 0.34);
      scene.add(rimLight);

      const fillLight = new THREE.DirectionalLight(0xffffff, Math.PI * 0.16);
      scene.add(fillLight);

      const updateStudioLights = () => {
        _vec3A.copy(camera.position).normalize();
        _lightRight.crossVectors(_vec3A, UP_AXIS);
        if (_lightRight.lengthSq() < 1e-5) {
          _lightRight.set(1, 0, 0);
        } else {
          _lightRight.normalize();
        }
        _lightUp.crossVectors(_lightRight, _vec3A).normalize();

        keyLight.position
          .copy(_vec3A)
          .multiplyScalar(0.54)
          .addScaledVector(_lightUp, 0.72)
          .addScaledVector(_lightRight, -0.44)
          .normalize()
          .multiplyScalar(16);

        rimLight.position
          .copy(_lightRight)
          .multiplyScalar(0.78)
          .addScaledVector(_lightUp, 0.28)
          .addScaledVector(_vec3A, -0.56)
          .normalize()
          .multiplyScalar(16);

        fillLight.position
          .copy(_lightRight)
          .multiplyScalar(-0.72)
          .addScaledVector(_lightUp, -0.32)
          .addScaledVector(_vec3A, 0.52)
          .normalize()
          .multiplyScalar(16);
      };
      updateStudioLights();

      // Soft contact shadow grounded beneath the cube
      let shadowTex = createContactShadowTexture(initialTheme.isDark);
      const shadowPlaneGeo = new THREE.PlaneGeometry(5.6, 5.6);
      const shadowPlaneMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.9,
      });
      const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = -2.25;
      if (!isMini) {
        scene.add(shadowPlane);
      } else {
        shadowPlane.visible = false;
      }

      // Controls (distances scale cleanly for narrow portrait mobile screens; disabled for mini preview controls)
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enabled = !isMini;
      controls.enableZoom = !isMini;
      controls.enableRotate = !isMini;
      controls.enablePan = false;
      controls.enableDamping = !isSoftwareGl && !isMini;
      controls.dampingFactor = 0.06;
      controls.minDistance = (isMini ? baseCamRadius * 0.8 : BASE_MIN_DISTANCE) * aspectScale;
      controls.maxDistance = Math.max(BASE_MAX_DISTANCE, effectiveDefaultRadius * 1.45);
      controls.target.set(0, 0, 0);
      controls.update();

      // Cube assembly root
      const cubeRoot = new THREE.Group();
      scene.add(cubeRoot);

      // Internal satin core sphere + subtle brushed steel collar accents (seen inside turn seams)
      const coreGeo = new THREE.SphereGeometry(1.12, 24, 24);
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0x20242c,
        roughness: 0.72,
        metalness: 0.12,
      });
      const coreMatFlat = new THREE.MeshBasicMaterial({
        color: 0x20242c,
        toneMapped: false,
      });
      const coreSphere: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(coreGeo, coreMat);
      cubeRoot.add(coreSphere);

      const axleGeo = new THREE.CylinderGeometry(0.14, 0.14, 2.7, 16);
      const axleMat = new THREE.MeshStandardMaterial({
        color: 0x9ca3af,
        roughness: 0.45,
        metalness: 0.15,
      });
      const axleMatFlat = new THREE.MeshBasicMaterial({
        color: 0x6b7280,
        toneMapped: false,
      });
      const axleX: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(axleGeo, axleMat);
      axleX.rotation.z = Math.PI / 2;
      const axleY: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(axleGeo, axleMat);
      const axleZ: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(axleGeo, axleMat);
      axleZ.rotation.x = Math.PI / 2;
      cubeRoot.add(axleX, axleY, axleZ);

      // Shared cubie & tile geometries + reusable PBR (lit) and pure flat (unlit) materials
      const bodyGeo = new RoundedBoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE, 3, 0.105);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x161922,
        roughness: 0.32,
        metalness: 0.12,
      });
      const bodyMatFlat = new THREE.MeshBasicMaterial({
        color: 0x1d222c,
        toneMapped: false,
      });
      const bodyMeshes: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = [];

      const tileGeo = createRoundedTileGeometry(TILE_SIZE, 0.12, 0.026);
      const maxAniso = renderer.capabilities.getMaxAnisotropy();

      const stickerMatCache = new Map<string, THREE.Material>();
      const skinMatCache = new Map<string, THREE.Material>();
      const letterTexCache = new Map<string, THREE.CanvasTexture>();

      const getStickerMaterial = (
        color: CubeColor | null,
        withLetter: boolean,
        homeId?: number,
      ): THREE.Material => {
        const isLit = lighting3DRef.current;

        // If this home sticker has a photo skin texture, prioritize it so photo tiles move with their piece
        if (homeId !== undefined) {
          const skinTex = skinTexMapRef.current.get(homeId);
          if (skinTex) {
            const skinKey = `${isLit ? 'LIT' : 'FLAT'}_S${skinVersionRef.current}_${homeId}`;
            const cachedSkin = skinMatCache.get(skinKey);
            if (cachedSkin) return cachedSkin;

            const skinMat = isLit
              ? new THREE.MeshPhysicalMaterial({
                  color: 0xffffff,
                  map: skinTex,
                  roughness: 0.34,
                  metalness: 0.0,
                  specularColor: new THREE.Color(0xffffff),
                  specularIntensity: 0.25,
                  clearcoat: 0,
                  toneMapped: false,
                })
              : new THREE.MeshBasicMaterial({
                  color: 0xffffff,
                  map: skinTex,
                  toneMapped: false,
                });
            skinMatCache.set(skinKey, skinMat);
            return skinMat;
          }
        }

        const overrideHex = color ? colorOverridesRef.current?.[color] : undefined;
        const resolvedHex = color ? (overrideHex ?? COLORS[color].hex) : null;
        const key = `${isLit ? 'LIT' : 'FLAT'}_${color ?? 'EMPTY'}_${resolvedHex ?? 'NONE'}_${withLetter ? 'L' : 'P'}`;
        const existing = stickerMatCache.get(key);
        if (existing) return existing;

        if (!color || !resolvedHex) {
          const emptyMat = isLit
            ? new THREE.MeshStandardMaterial({
                color: 0x3b4252,
                roughness: 0.42,
                metalness: 0.06,
                toneMapped: false,
              })
            : new THREE.MeshBasicMaterial({
                color: 0x3b4252,
                toneMapped: false,
              });
          stickerMatCache.set(key, emptyMat);
          return emptyMat;
        }

        const meta = COLORS[color];
        let map: THREE.CanvasTexture | undefined;
        if (withLetter) {
          const texKey = `${color}_${resolvedHex}`;
          map = letterTexCache.get(texKey);
          if (!map) {
            map = createLetterTexture(meta.shortLabel, resolvedHex, meta.textHex);
            map.anisotropy = maxAniso;
            letterTexCache.set(texKey, map);
          }
        }

        // Lit mode tints specularColor & sheenColor to each tile's own vivid hue (clearcoat: 0)
        // so specular highlights deepen & glow in the tile's color instead of bleaching white.
        let litMat: THREE.Material;
        if (isLit) {
          const baseCol = new THREE.Color(resolvedHex);
          const maxCh = Math.max(baseCol.r, baseCol.g, baseCol.b, 0.001);
          const vividCol = new THREE.Color(
            baseCol.r / maxCh,
            baseCol.g / maxCh,
            baseCol.b / maxCh,
          );
          const isWhiteTile = color === 'W';
          const specCol = isWhiteTile ? new THREE.Color(0xffffff) : vividCol;
          const sheenCol = isWhiteTile ? new THREE.Color(0xe2e8f0) : vividCol;

          const physMat = new THREE.MeshPhysicalMaterial({
            color: withLetter ? 0xffffff : baseCol,
            map: map ?? null,
            roughness: isWhiteTile ? 0.40 : 0.36,
            metalness: isWhiteTile ? 0.0 : 0.04,
            specularColor: specCol,
            specularIntensity: isWhiteTile ? 0.24 : 0.72,
            sheen: isWhiteTile ? 0.14 : 0.42,
            sheenColor: sheenCol,
            sheenRoughness: 0.38,
            clearcoat: 0,
            toneMapped: false,
          });
          physMat.customProgramCacheKey = () => 'ayeescube-complementary-tile-v1';
          physMat.onBeforeCompile = (shader) => {
            shader.fragmentShader = shader.fragmentShader.replace(
              '#include <lights_fragment_end>',
              `#include <lights_fragment_end>
              {
                vec3 _tileBase = diffuseColor.rgb;
                float _maxC = max(_tileBase.r, max(_tileBase.g, _tileBase.b));
                float _minC = min(_tileBase.r, min(_tileBase.g, _tileBase.b));
                float _sat = (_maxC - _minC) / max(_maxC, 0.001);
                if (_sat > 0.22) {
                  vec3 _pureHue = _tileBase / max(_maxC, 0.001);
                  float _baseLuma = max(dot(_tileBase, vec3(0.2126, 0.7152, 0.0722)), 0.035);
                  float _directScalar = dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722)) / _baseLuma;
                  float _indirectScalar = dot(reflectedLight.indirectDiffuse, vec3(0.2126, 0.7152, 0.0722)) / _baseLuma;
                  float _specScalar = dot(reflectedLight.directSpecular, vec3(0.2126, 0.7152, 0.0722));
                  float _lightAmt = clamp(_directScalar + _indirectScalar, 0.28, 1.10);

                  vec3 _deepShade = _tileBase * 0.54;
                  vec3 _vividLit = _pureHue * min(1.02, _maxC * mix(0.92, 1.18, smoothstep(0.50, 1.05, _lightAmt)));
                  vec3 _shadedColor = mix(_deepShade, _vividLit, smoothstep(0.28, 0.96, _lightAmt));
                  reflectedLight.directDiffuse = _shadedColor * 0.72;
                  reflectedLight.indirectDiffuse = _shadedColor * 0.28;

                  // Pure hue-matched spotlight & edge bevel gleam (zero white bleed)
                  reflectedLight.directSpecular = _pureHue * clamp(_specScalar * 1.55, 0.0, 0.34);
                  float _fresnel = pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 2.4);
                  reflectedLight.indirectSpecular += _pureHue * (_fresnel * min(0.22, _maxC * 0.32));
                }
              }`,
            );
          };
          litMat = physMat;
        } else {
          litMat = new THREE.MeshBasicMaterial({
            color: withLetter ? 0xffffff : new THREE.Color(resolvedHex),
            map: map ?? null,
            toneMapped: false,
          });
        }
        stickerMatCache.set(key, litMat);
        return litMat;
      };

      // Build all 26 visible cubies
      const cubies: CubieEntry[] = [];
      const raycastTargets: THREE.Mesh[] = [];

      const normals: { n: [number, number, number]; rot: [number, number, number] }[] = [
        { n: [1, 0, 0], rot: [0, Math.PI / 2, 0] },
        { n: [-1, 0, 0], rot: [0, -Math.PI / 2, 0] },
        { n: [0, 1, 0], rot: [-Math.PI / 2, 0, 0] },
        { n: [0, -1, 0], rot: [Math.PI / 2, 0, 0] },
        { n: [0, 0, 1], rot: [0, 0, 0] },
        { n: [0, 0, -1], rot: [0, Math.PI, 0] },
      ];

      for (let x = -1; x <= 1; x++) {
        for (let y = -1; y <= 1; y++) {
          for (let z = -1; z <= 1; z++) {
            if (x === 0 && y === 0 && z === 0) continue;

            const group = new THREE.Group();
            group.position.set(x * CUBIE_STEP, y * CUBIE_STEP, z * CUBIE_STEP);

            const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
            if (!isSoftwareGl) {
              bodyMesh.castShadow = true;
              bodyMesh.receiveShadow = true;
            }
            bodyMeshes.push(bodyMesh);
            group.add(bodyMesh);

            const stickers: CubieEntry['stickers'] = [];
            for (const { n: [nx, ny, nz], rot } of normals) {
              const isExterior =
                (nx === 1 && x === 1) ||
                (nx === -1 && x === -1) ||
                (ny === 1 && y === 1) ||
                (ny === -1 && y === -1) ||
                (nz === 1 && z === 1) ||
                (nz === -1 && z === -1);
              if (!isExterior) continue;

              const faceletIndex = cubieNormalToFaceletIndex(x, y, z, nx, ny, nz);
              if (faceletIndex === null) continue;

              const tile = new THREE.Mesh(tileGeo, getStickerMaterial(null, false));
              tile.position.set(nx * TILE_OFFSET, ny * TILE_OFFSET, nz * TILE_OFFSET);
              tile.rotation.set(rot[0], rot[1], rot[2]);
              tile.userData.faceletIndex = faceletIndex;
              group.add(tile);
              raycastTargets.push(tile);

              stickers.push({
                mesh: tile,
                faceletIndex,
                localNormal: new THREE.Vector3(nx, ny, nz),
              });
            }

            cubeRoot.add(group);
            cubies.push({
              group,
              homeCoords: new THREE.Vector3(x, y, z),
              stickers,
            });
          }
        }
      }

      // Preview arrow holder
      let previewArrow: THREE.Group | null = null;
      const disposeGroup = (g: THREE.Group) => {
        g.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
          }
        });
      };

      const setPreviewArrow = (move: string | null) => {
        if (previewArrow) {
          cubeRoot.remove(previewArrow);
          disposeGroup(previewArrow);
          previewArrow = null;
        }
        if (move) {
          const arrow = buildMoveArrowGroup(move, lighting3DRef.current);
          if (arrow) {
            previewArrow = arrow;
            cubeRoot.add(arrow);
          }
          const parsed = parseMove(move);
          if (parsed && autoFocusPreviewRef.current) focusFace(parsed.face);
        } else if (isMini) {
          resetCamera();
        }
        requestRender();
      };

      // Reset all cubies to canonical lattice and apply authoritative facelet colors + photo skin tiles
      const applyFacelets = (state: CubeFacelets, onlyWhenIdle = false) => {
        if (onlyWhenIdle && activeTurn) return;
        const useLetters = showLettersRef.current;
        const ids = stickerIdsRef.current;
        for (const c of cubies) {
          c.group.position.set(
            c.homeCoords.x * CUBIE_STEP,
            c.homeCoords.y * CUBIE_STEP,
            c.homeCoords.z * CUBIE_STEP,
          );
          c.group.rotation.set(0, 0, 0);
          c.group.updateMatrix();
          for (const s of c.stickers) {
            const color = state[s.faceletIndex] ?? null;
            const homeId = ids ? (ids[s.faceletIndex] ?? s.faceletIndex) : s.faceletIndex;
            s.mesh.material = getStickerMaterial(color, useLetters, homeId);
          }
        }
        requestRender();
      };

      // Render-on-demand loop with software-WebGL pacing
      let frameId = 0;
      let disposed = false;
      let renderBusy = false;
      let renderDirty = false;
      let activeTurn: ActiveTurn | null = null;
      let cameraTransitionActive = false;
      let speedOrbitActive = false;
      let camTransElapsed = 0;
      let camTransDuration = 360;
      let camStartRadius = baseCamRadius;
      let camGoalRadius = baseCamRadius;
      let camTotalAngle = 0;
      let viewInsetActive = false;
      let viewInsetElapsed = 0;
      const VIEW_INSET_DURATION = UI_TRANSITION_MS;
      let startViewX = curViewX;
      let startViewY = curViewY;
      let goalViewX = curViewX;
      let goalViewY = curViewY;
      let startInsetScale = curInsetScale;
      let goalInsetScale = curInsetScale;
      let lastTickTime = performance.now();

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 6);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 65);
          }
        };
        frameId = window.setTimeout(poll, 6);
      }

      let bodySpringActive = false;
      const bodyRot = new THREE.Vector3();
      const bodyRotVel = new THREE.Vector3();
      const bodyPos = new THREE.Vector3();
      const bodyPosVel = new THREE.Vector3();

      const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
      // Fast magnetic cube detent: brisk whip reaching subtle ~1.8° kiss past 90° around t=0.78 then snapping cleanly back to 1.0
      const easeMagneticSnap = (t: number) => {
        if (t >= 1) return 1;
        const base = 1 - Math.pow(1 - t, 2.65);
        const overshoot = Math.sin(Math.PI * Math.pow(t, 1.5)) * 0.022 * Math.sin(t * Math.PI);
        return base + overshoot;
      };
      const easeInOutCubic = (t: number) =>
        t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      const finishActiveTurn = (turn: ActiveTurn) => {
        turn.pivot.setRotationFromAxisAngle(turn.axisVec, turn.targetAngle);
        turn.pivot.updateMatrixWorld(true);
        for (const c of turn.cubies) {
          cubeRoot.attach(c.group);
        }
        cubeRoot.remove(turn.pivot);
        // Reset visual cubies directly back to exact canonical state after the turn completes
        // (parent React state updates right after this promise resolves!)
        activeTurn = null;
        turn.resolve();
      };

      const cancelActiveTurn = () => {
        if (!activeTurn) return;
        const t = activeTurn;
        activeTurn = null;
        for (const c of t.cubies) cubeRoot.attach(c.group);
        cubeRoot.remove(t.pivot);
        t.resolve();
      };

      function requestRender() {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          const now = performance.now();
          const dt = Math.min(0.05, Math.max(0.001, (now - lastTickTime) / 1000));
          lastTickTime = now;

          let needsMore = false;

          if (activeTurn) {
            activeTurn.elapsed =
              activeTurn.startPerf !== undefined
                ? now - activeTurn.startPerf
                : activeTurn.elapsed + dt * 1000;
            const rawT = Math.min(1, activeTurn.elapsed / activeTurn.duration);
            const eased = activeTurn.magneticSnap
              ? easeMagneticSnap(rawT)
              : easeOutCubic(rawT);
            const curAngle = THREE.MathUtils.lerp(
              activeTurn.startAngle,
              activeTurn.targetAngle,
              eased,
            );
            activeTurn.pivot.setRotationFromAxisAngle(activeTurn.axisVec, curAngle);
            if (rawT >= 1) {
              finishActiveTurn(activeTurn);
            } else {
              needsMore = true;
            }
          }

          if (bodySpringActive) {
            const springK = 220;
            const springD = 22;
            bodyRotVel.x += (-springK * bodyRot.x - springD * bodyRotVel.x) * dt;
            bodyRotVel.y += (-springK * bodyRot.y - springD * bodyRotVel.y) * dt;
            bodyRotVel.z += (-springK * bodyRot.z - springD * bodyRotVel.z) * dt;
            bodyRot.addScaledVector(bodyRotVel, dt);
            bodyRot.x = THREE.MathUtils.clamp(bodyRot.x, -0.075, 0.075);
            bodyRot.y = THREE.MathUtils.clamp(bodyRot.y, -0.085, 0.085);
            bodyRot.z = THREE.MathUtils.clamp(bodyRot.z, -0.075, 0.075);

            bodyPosVel.x += (-springK * bodyPos.x - springD * bodyPosVel.x) * dt;
            bodyPosVel.y += (-springK * bodyPos.y - springD * bodyPosVel.y) * dt;
            bodyPosVel.z += (-springK * bodyPos.z - springD * bodyPosVel.z) * dt;
            bodyPos.addScaledVector(bodyPosVel, dt);
            bodyPos.clampLength(0, 0.07);

            cubeRoot.rotation.set(bodyRot.x, bodyRot.y, bodyRot.z);
            cubeRoot.position.copy(bodyPos);

            const settled =
              bodyRot.lengthSq() < 1e-6 &&
              bodyRotVel.lengthSq() < 1e-5 &&
              bodyPos.lengthSq() < 1e-6 &&
              bodyPosVel.lengthSq() < 1e-5;
            if (settled) {
              bodyRot.set(0, 0, 0);
              bodyRotVel.set(0, 0, 0);
              bodyPos.set(0, 0, 0);
              bodyPosVel.set(0, 0, 0);
              cubeRoot.rotation.set(0, 0, 0);
              cubeRoot.position.set(0, 0, 0);
              bodySpringActive = false;
            } else {
              needsMore = true;
            }
          }

          if (viewInsetActive) {
            viewInsetElapsed += dt * 1000;
            const rawT = Math.min(1, viewInsetElapsed / VIEW_INSET_DURATION);
            const eased = easeInOutCubic(rawT);
            const prevScale = curInsetScale;
            curViewX = THREE.MathUtils.lerp(startViewX, goalViewX, eased);
            curViewY = THREE.MathUtils.lerp(startViewY, goalViewY, eased);
            curInsetScale = THREE.MathUtils.lerp(startInsetScale, goalInsetScale, eased);
            aspectScale = (isMini ? 1.0 : getViewportScale(viewW, viewH)) * curInsetScale;
            effectiveDefaultRadius = baseCamRadius * aspectScale;
            controls.minDistance = (isMini ? baseCamRadius * 0.8 : BASE_MIN_DISTANCE) * aspectScale;
            controls.maxDistance = Math.max(BASE_MAX_DISTANCE, effectiveDefaultRadius * 1.45);
            if (prevScale > 0) {
              const nextDist = THREE.MathUtils.clamp(
                camera.position.length() * (curInsetScale / prevScale),
                controls.minDistance,
                controls.maxDistance,
              );
              camera.position.setLength(nextDist);
            }
            applyProjection(viewW, viewH);
            if (rawT >= 1) {
              curViewX = goalViewX;
              curViewY = goalViewY;
              curInsetScale = goalInsetScale;
              viewInsetActive = false;
            } else {
              needsMore = true;
            }
          }

          if (speedOrbitActive) {
            _vec3A.copy(camera.position).sub(controls.target);
            const curLen = _vec3A.length();
            const radius = THREE.MathUtils.clamp(
              curLen > 1e-4 ? curLen : effectiveDefaultRadius,
              controls.minDistance,
              controls.maxDistance,
            );
            if (curLen > 1e-4) _vec3A.divideScalar(curLen);
            else _vec3A.copy(DEFAULT_CAM_DIR);

            const dot = THREE.MathUtils.clamp(_vec3A.dot(_speedGoalDir), -1, 1);
            const angle = Math.acos(dot);
            if (angle < 0.008) {
              camera.position.copy(_speedGoalDir).multiplyScalar(radius);
              controls.target.set(0, 0, 0);
              speedOrbitActive = false;
            } else {
              if (dot < -0.995) {
                _camAxis.crossVectors(_vec3A, UP_AXIS);
                if (_camAxis.lengthSq() < 1e-4) _camAxis.copy(FALLBACK_AXIS);
                _camAxis.normalize();
              } else {
                _camAxis.crossVectors(_vec3A, _speedGoalDir).normalize();
              }
              // Smooth athletic chase rate: swings cube cleanly on its axis across faces (~150-220ms) while letting triggers flow naturally
              const stepFrac = 1 - Math.exp(-7.2 * dt);
              _quatA.setFromAxisAngle(_camAxis, angle * stepFrac);
              _vec3A.applyQuaternion(_quatA);
              camera.position.copy(_vec3A).multiplyScalar(radius);
              controls.target.lerp(ORIGIN, stepFrac);
              needsMore = true;
            }
          }

          if (cameraTransitionActive) {
            camTransElapsed += dt * 1000;
            const rawT = Math.min(1, camTransElapsed / camTransDuration);
            const eased = easeOutCubic(rawT);
            _quatA.setFromAxisAngle(_camAxis, camTotalAngle * eased);
            _vec3A.copy(_camStartDir).applyQuaternion(_quatA);
            const radius = THREE.MathUtils.lerp(camStartRadius, camGoalRadius, eased);
            camera.position.copy(_vec3A).multiplyScalar(radius);
            controls.target.lerpVectors(_camStartTarget, ORIGIN, eased);
            if (rawT >= 1) {
              camera.position.copy(_camGoalDir).multiplyScalar(camGoalRadius);
              controls.target.set(0, 0, 0);
              cameraTransitionActive = false;
            } else {
              needsMore = true;
            }
          }

          controls.update();

          // Keep the 3-point studio lighting anchored to the camera basis so every side stays
          // sculpted with crisp directional depth and rim highlights from whichever angle you orbit
          if (lighting3DRef.current) {
            updateStudioLights();
          }

          if (touchCompass) {
            updateTouchCompass(touchCompass, dt);
            needsMore = true;
          }
          if (dragGuide) {
            tickDragGuide(dragGuide, dt);
            needsMore = true;
          }

          // Fade out contact shadow below horizon or when 3D lighting is turned off
          const shadowFade = !isMini && lighting3DRef.current
            ? THREE.MathUtils.smoothstep(camera.position.y, -0.2, 1.2)
            : 0;
          shadowPlaneMat.opacity = 0.9 * shadowFade;
          shadowPlane.visible = shadowFade > 0.01;

          renderer.render(scene, camera);

          const done = () => {
            renderBusy = false;
            if (renderDirty || needsMore) requestRender();
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      }

      let dragOrbitActive = false;
      let lastAxisSoundMs = 0;
      const lastDragDir = new THREE.Vector3();

      const triggerAxisSound = (angleRad: number, minCooldownMs = 170, pitchBias = 1) => {
        if (isMini || !soundEnabledRef.current) return;
        const nowMs = performance.now();
        if (nowMs - lastAxisSoundMs < minCooldownMs) return;
        lastAxisSoundMs = nowMs;
        playCubeAxisSound(true, {
          pitchBias,
          volume: THREE.MathUtils.clamp(0.55 + angleRad * 0.2, 0.55, 0.96),
        });
      };

      controls.addEventListener('change', () => {
        if (dragOrbitActive && !isMini) {
          _dragCurDir.copy(camera.position).sub(controls.target).normalize();
          const dot = THREE.MathUtils.clamp(lastDragDir.dot(_dragCurDir), -1, 1);
          const dragAngle = Math.acos(dot);
          if (dragAngle >= 0.36) {
            lastDragDir.copy(_dragCurDir);
            triggerAxisSound(dragAngle, 240, 0.98 + Math.min(0.08, dragAngle * 0.05));
          }
        }
        requestRender();
      });
      controls.addEventListener('start', () => {
        cameraTransitionActive = false;
        speedOrbitActive = false;
        dragOrbitActive = true;
        lastDragDir.copy(camera.position).sub(controls.target).normalize();
      });
      controls.addEventListener('end', () => {
        dragOrbitActive = false;
      });

      // Orbit smoothly along the sphere around the cube (never clipping through it)
      const startCameraOrbit = (
        goalDir: THREE.Vector3,
        targetRadius?: number,
        immediate = false,
      ) => {
        speedOrbitActive = false;
        _vec3A.copy(camera.position).sub(controls.target);
        const curLen = _vec3A.length();
        camStartRadius = THREE.MathUtils.clamp(
          curLen > 1e-4 ? curLen : baseCamRadius,
          controls.minDistance,
          controls.maxDistance,
        );
        camGoalRadius = THREE.MathUtils.clamp(
          targetRadius ?? camStartRadius,
          controls.minDistance,
          controls.maxDistance,
        );
        if (curLen > 1e-4) _camStartDir.copy(_vec3A).divideScalar(curLen);
        else _camStartDir.copy(DEFAULT_CAM_DIR);
        _camGoalDir.copy(goalDir).normalize();
        _camStartTarget.copy(controls.target);

        if (immediate) {
          camera.position.copy(_camGoalDir).multiplyScalar(camGoalRadius);
          controls.target.set(0, 0, 0);
          cameraTransitionActive = false;
          controls.update();
          const shadowFade = !isMini && lighting3DRef.current
            ? THREE.MathUtils.smoothstep(camera.position.y, -0.2, 1.2)
            : 0;
          shadowPlaneMat.opacity = 0.9 * shadowFade;
          shadowPlane.visible = shadowFade > 0.01;
          requestRender();
          return;
        }

        const dot = THREE.MathUtils.clamp(_camStartDir.dot(_camGoalDir), -1, 1);
        camTotalAngle = Math.acos(dot);

        // Skip tiny wobbles when already facing the target (use tighter threshold when resetting zoom too)
        const radiusThreshold = targetRadius !== undefined ? 0.05 : 0.12;
        const angleThreshold = targetRadius !== undefined ? 0.06 : 0.17;
        const radiusChanged = Math.abs(camGoalRadius - camStartRadius) > radiusThreshold;
        if (camTotalAngle < angleThreshold && !radiusChanged) {
          cameraTransitionActive = false;
          return;
        }

        if (camTotalAngle >= 0.25) {
          triggerAxisSound(camTotalAngle, 160, camTotalAngle > 1.8 ? 0.95 : 1.0);
        }

        if (dot < -0.995) {
          // Antipodal 180° sweep (e.g. F <-> B or U <-> D): pick a stable perpendicular axis
          _camAxis.crossVectors(_camStartDir, UP_AXIS);
          if (_camAxis.lengthSq() < 1e-4) _camAxis.copy(FALLBACK_AXIS);
          _camAxis.normalize();
        } else if (camTotalAngle < 1e-4) {
          _camAxis.copy(UP_AXIS);
          camTotalAngle = 0;
        } else {
          _camAxis.crossVectors(_camStartDir, _camGoalDir).normalize();
        }

        camTransElapsed = 0;
        // Calm tutorial pace so users can comfortably follow the camera around to the turning face
        camTransDuration = THREE.MathUtils.clamp(480 + (camTotalAngle / Math.PI) * 370, 480, 850);
        cameraTransitionActive = true;
        lastTickTime = performance.now();
        requestRender();
      };

      const focusFace = (face: FaceKey, immediate = false) => {
        startCameraOrbit(FACE_VIEW_DIRS[face], undefined, immediate);
      };

      const speedChaseFace = (face: FaceKey) => {
        cameraTransitionActive = false;
        _speedGoalDir.copy(FACE_VIEW_DIRS[face]).normalize();
        _vec3A.copy(camera.position).sub(controls.target).normalize();
        const dot = THREE.MathUtils.clamp(_vec3A.dot(_speedGoalDir), -1, 1);
        const angle = Math.acos(dot);
        if (angle >= 0.42) {
          triggerAxisSound(angle, 180, 1.06);
        }
        speedOrbitActive = true;
      };

      const animateMove = (
        notation: string,
        durationMs = 280,
        cameraMode: CubeAnimateCameraMode | boolean = 'tutorial',
      ): Promise<void> => {
        const parsed = parseMove(notation);
        if (!parsed) return Promise.resolve();
        cancelActiveTurn();

        const mode: CubeAnimateCameraMode =
          cameraMode === true ? 'none' : cameraMode === false ? 'tutorial' : cameraMode;

        if (mode === 'tutorial') {
          focusFace(parsed.face);
        } else if (mode === 'speed') {
          speedChaseFace(parsed.face);
        }

        const { axis, layer, axisVec, angle } = getMoveAxisAndAngle(parsed.face, parsed.turns);
        const layerCubies = cubies.filter((c) => Math.round(c.homeCoords[axis]) === layer);

        const pivot = new THREE.Group();
        cubeRoot.add(pivot);
        for (const c of layerCubies) {
          pivot.attach(c.group);
        }

        // Hide arrow during the actual slice rotation for ultra-clean visual feedback
        if (previewArrow) previewArrow.visible = false;

        // Caller controls exact ergonomic timing in 'speed'/'none'; tutorial mode weights 180° turns
        const turnDuration =
          mode === 'tutorial' && parsed.turns === 2 ? durationMs * 1.25 : durationMs;

        // Subtle tactile hand-torque reaction + ergonomic grip tilt during Speed Solve turns
        if (!isMini && durationMs <= 180) {
          const turnDir = Math.sign(angle) || 1;
          const weight = parsed.turns === 2 ? 1.25 : 1.0;
          const torqueAmp = 0.24 * weight;
          bodyRotVel.addScaledVector(axisVec, -turnDir * torqueAmp);
          // Slight ergonomic wrist lean when reaching for L/B/D faces so two-handed speedcubing reads naturally
          if (parsed.face === 'L') bodyRotVel.y += 0.22;
          else if (parsed.face === 'B') bodyRotVel.x -= 0.24;
          else if (parsed.face === 'F') bodyRotVel.z -= turnDir * 0.12;
          else if (parsed.face === 'D') bodyRotVel.x += 0.14;
          bodyPosVel.y -= 0.14 * weight;
          bodyPosVel.x += (parsed.face === 'R' ? -0.09 : parsed.face === 'L' ? 0.09 : 0);
          bodySpringActive = true;
        }

        return new Promise<void>((resolve) => {
          const startNow = performance.now();
          activeTurn = {
            pivot,
            cubies: layerCubies,
            axisVec,
            startAngle: 0,
            targetAngle: angle,
            elapsed: 0,
            duration: turnDuration,
            startPerf: durationMs <= 180 ? startNow : undefined,
            magneticSnap: !isMini && durationMs <= 180,
            resolve: () => {
              if (previewArrow) previewArrow.visible = true;
              resolve();
            },
          };
          lastTickTime = startNow;
          requestRender();
        });
      };

      const focusBack = () => {
        startCameraOrbit(BACK_CAM_DIR, effectiveDefaultRadius);
      };

      const resetCamera = () => {
        startCameraOrbit(DEFAULT_CAM_DIR, effectiveDefaultRadius);
      };

      const snapToState = (next: CubeFacelets, nextStickerIds?: number[]) => {
        if (nextStickerIds) {
          stickerIdsRef.current = nextStickerIds;
        }
        cancelActiveTurn();
        applyFacelets(next);
      };

      // Direct tactile mouse & touch drag-to-turn slices with camera lock & magnetic detent
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      const activePointers = new Set<number>();

      interface DragSession {
        pointerId: number;
        startX: number;
        startY: number;
        lastX: number;
        lastY: number;
        hitCubie: CubieEntry;
        hitNormal: THREE.Vector3;
        hitPoint: THREE.Vector3;
        hitFaceletIndex: number;
        mode: 'pending' | 'dial' | 'swipe';
        face: FaceKey | null;
        axis: 'x' | 'y' | 'z' | null;
        cwSign: number;
        axisVec: THREE.Vector3 | null;
        pivot: THREE.Group | null;
        layerCubies: CubieEntry[];
        // For swipe mode:
        screenDirX: number;
        screenDirY: number;
        pxPerRad: number;
        angleSign: number;
        // For dial mode:
        centerPxX: number;
        centerPxY: number;
        prevDialAngle: number;
        accumRawAngle: number;
        currentAngle: number;
        lastNotch: number;
        lastTime: number;
        velocity: number;
      }

      let drag: DragSession | null = null;
      let touchCompass: TouchCompassState | null = null;
      let dragGuide: DragVisualState | null = null;

      const emitDragHud = (
        next: {
          mode: 'locked' | 'turning';
          face: FaceKey;
          axisLabel: string;
          notation: string;
          direction: string;
          tone: 'neutral' | 'commit' | 'warn';
          hint: string;
        } | null,
      ) => {
        const key = next
          ? `${next.mode}|${next.face}|${next.axisLabel}|${next.notation}|${next.direction}|${next.tone}|${next.hint}`
          : '';
        if (key === lastHudKeyRef.current) return;
        lastHudKeyRef.current = key;
        setDragHud(next);
      };

      const clearTouchVisuals = () => {
        if (touchCompass) {
          cubeRoot.remove(touchCompass.group);
          disposeGroup(touchCompass.group);
          touchCompass = null;
        }
        if (dragGuide) {
          cubeRoot.remove(dragGuide.group);
          disposeGroup(dragGuide.group);
          dragGuide = null;
        }
        emitDragHud(null);
      };

      const setCanvasCursor = (cursor: string) => {
        if (renderer.domElement.style.cursor !== cursor) {
          renderer.domElement.style.cursor = cursor;
        }
      };

      const releaseDragPivot = (d: DragSession, snapBack = true) => {
        if (d.pivot) {
          for (const c of d.layerCubies) cubeRoot.attach(c.group);
          cubeRoot.remove(d.pivot);
          d.pivot = null;
        }
        clearTouchVisuals();
        if (snapBack) {
          if (previewArrow) previewArrow.visible = true;
          requestRender();
        }
      };

      const cancelActiveDrag = () => {
        if (!drag) return;
        const d = drag;
        drag = null;
        if (d.pointerId >= 0) {
          try {
            renderer.domElement.releasePointerCapture(d.pointerId);
          } catch {
            // ignore
          }
        }
        releaseDragPivot(d, true);
        controls.enabled = true;
        setCanvasCursor('grab');
        onLockStateChangeRef.current?.({ mode: 'idle', face: null });
      };

      const lockDragToFace = (
        d: DragSession,
        face: FaceKey,
        axis: 'x' | 'y' | 'z',
        layer: number,
        cwSign: number,
        mode: 'dial' | 'swipe',
      ) => {
        const axisVec =
          axis === 'x'
            ? new THREE.Vector3(1, 0, 0)
            : axis === 'y'
            ? new THREE.Vector3(0, 1, 0)
            : new THREE.Vector3(0, 0, 1);
        const layerCubies = cubies.filter((c) => Math.round(c.homeCoords[axis]) === layer);
        const pivot = new THREE.Group();
        cubeRoot.add(pivot);
        for (const c of layerCubies) {
          pivot.attach(c.group);
        }
        d.mode = mode;
        d.face = face;
        d.axis = axis;
        d.cwSign = cwSign;
        d.axisVec = axisVec;
        d.pivot = pivot;
        d.layerCubies = layerCubies;
        if (previewArrow) previewArrow.visible = false;
        // Replace touch compass with sleek locked-axis flowing orbital track + bead
        if (touchCompass) {
          cubeRoot.remove(touchCompass.group);
          disposeGroup(touchCompass.group);
          touchCompass = null;
        }
        if (dragGuide) {
          cubeRoot.remove(dragGuide.group);
          disposeGroup(dragGuide.group);
          dragGuide = null;
        }
        dragGuide = buildDragGuideState(axis, layer, d.hitPoint);
        updateDragGuideState(dragGuide, 0, TOUCH_COLOR_NEUTRAL, false);
        cubeRoot.add(dragGuide.group);
        setCanvasCursor('grabbing');
        emitDragHud({
          mode: 'turning',
          face,
          axisLabel: axis.toUpperCase(),
          notation: face,
          direction: '0°',
          tone: 'neutral',
          hint: mode === 'dial' ? 'Twist ring' : 'Axis locked',
        });
        onSliceDragStartRef.current?.(face);
        onLockStateChangeRef.current?.({ mode: 'turning', face });
        requestRender();
      };

      const onPointerDown = (e: PointerEvent) => {
        activePointers.add(e.pointerId);

        // Multi-touch pinch always wins and hands control straight back to OrbitControls zoom
        if (activePointers.size > 1) {
          cancelActiveDrag();
          return;
        }

        if (!allowSliceDragRef.current || activeTurn || e.button > 0) return;

        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(raycastTargets, false);
        if (hits.length === 0) {
          // Pointer started on empty background -> orbit camera normally
          controls.enabled = true;
          return;
        }

        const hit = hits[0];
        const hitMesh = hit.object as THREE.Mesh;
        const faceletIndex = hitMesh.userData.faceletIndex;
        let hitCubie: CubieEntry | null = null;
        let hitNormal: THREE.Vector3 | null = null;
        for (const c of cubies) {
          const st = c.stickers.find((s) => s.mesh === hitMesh);
          if (st) {
            hitCubie = c;
            hitNormal = st.localNormal.clone();
            break;
          }
        }
        if (!hitCubie || !hitNormal) return;

        // Immediately lock camera orbit before OrbitControls sees this pointerdown
        e.stopPropagation();
        cameraTransitionActive = false;
        controls.enabled = false;
        try {
          renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }

        const hitAxis: 'x' | 'y' | 'z' =
          Math.abs(hitNormal.x) > 0.5 ? 'x' : Math.abs(hitNormal.y) > 0.5 ? 'y' : 'z';
        const hitLayer = Math.round(hitNormal[hitAxis]);
        const hitFace = sliceToFace(hitAxis, hitLayer);

        // Compute valid outer-slice turn directions right from this touched sticker
        const t1 =
          Math.abs(hitNormal.x) > 0.5 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
        const t2 =
          Math.abs(hitNormal.z) > 0.5 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
        const validDirs: THREE.Vector3[] = [];
        for (const base of [t1, t2]) {
          const rotAxis = new THREE.Vector3().crossVectors(hitNormal, base);
          const rotKey: 'x' | 'y' | 'z' =
            Math.abs(rotAxis.x) > 0.5 ? 'x' : Math.abs(rotAxis.y) > 0.5 ? 'y' : 'z';
          const rotLayer = Math.round(hitCubie.homeCoords[rotKey]);
          if (sliceToFace(rotKey, rotLayer)) {
            validDirs.push(base.clone(), base.clone().negate());
          }
        }
        const isCenterSticker = validDirs.length === 0;

        clearTouchVisuals();
        touchCompass = buildTouchCompassGroup(hitCubie, hitNormal, validDirs, isCenterSticker);
        cubeRoot.add(touchCompass.group);

        drag = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
          hitCubie,
          hitNormal,
          hitPoint: hit.point.clone(),
          hitFaceletIndex: typeof faceletIndex === 'number' ? faceletIndex : -1,
          mode: 'pending',
          face: hitFace?.face ?? null,
          axis: null,
          cwSign: 1,
          axisVec: null,
          pivot: null,
          layerCubies: [],
          screenDirX: 0,
          screenDirY: 0,
          pxPerRad: 110,
          angleSign: 1,
          centerPxX: 0,
          centerPxY: 0,
          prevDialAngle: 0,
          accumRawAngle: 0,
          currentAngle: 0,
          lastNotch: 0,
          lastTime: performance.now(),
          velocity: 0,
        };
        setCanvasCursor('grabbing');
        if (hitFace) {
          emitDragHud({
            mode: 'locked',
            face: hitFace.face,
            axisLabel: hitAxis.toUpperCase(),
            notation: hitFace.face,
            direction: '',
            tone: 'neutral',
            hint: isCenterSticker ? 'Twist ring to turn face' : 'Swipe along arrows',
          });
        }
        onLockStateChangeRef.current?.({ mode: 'locked', face: hitFace?.face ?? null });
        requestRender();
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!drag) {
          // Subtle desktop hover cursor cue (grab over cube, default over empty orbit space)
          if (e.pointerType === 'mouse' && allowSliceDragRef.current && !activeTurn) {
            const rect = renderer.domElement.getBoundingClientRect();
            pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
            raycaster.setFromCamera(pointer, camera);
            const hits = raycaster.intersectObjects(raycastTargets, false);
            setCanvasCursor(hits.length > 0 ? 'grab' : 'default');
          }
          return;
        }

        if (e.pointerId !== drag.pointerId) return;
        const d = drag;
        const dx = e.clientX - d.startX;
        const dy = e.clientY - d.startY;
        const now = performance.now();

        if (d.mode === 'pending') {
          const dist = Math.hypot(dx, dy);
          const lockThreshold = e.pointerType === 'touch' ? 14 : 9;
          if (dist < lockThreshold) return;

          const rect = renderer.domElement.getBoundingClientRect();
          const camDir = _vec3A.copy(camera.position).normalize();
          const facingDot = d.hitNormal.dot(camDir);
          const previewParsed = previewMoveRef.current ? parseMove(previewMoveRef.current) : null;
          const matchesPreviewFace =
            Boolean(previewParsed) &&
            d.hitNormal.dot(faceKeyToNormal(previewParsed!.face)) > 0.9;

          // Compute face center in screen coordinates for intentional circular dial twisting
          const faceCenterWorld = d.hitNormal.clone().multiplyScalar(CUBIE_STEP * 1.5);
          const centerPx = projectToScreen(faceCenterWorld, camera, rect);
          const rx = d.startX - centerPx.x;
          const ry = d.startY - centerPx.y;
          const rLen = Math.hypot(rx, ry);

          // Check whether touched sticker is the face center (no outer slice directions)
          const t1Check =
            Math.abs(d.hitNormal.x) > 0.5 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
          const t2Check =
            Math.abs(d.hitNormal.z) > 0.5 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
          const isCenterSticker = [t1Check, t2Check].every((base) => {
            const ra = new THREE.Vector3().crossVectors(d.hitNormal, base);
            const ak: 'x' | 'y' | 'z' =
              Math.abs(ra.x) > 0.5 ? 'x' : Math.abs(ra.y) > 0.5 ? 'y' : 'z';
            return !sliceToFace(ak, Math.round(d.hitCubie.homeCoords[ak]));
          });

          const tangentScore =
            rLen > 20 ? Math.abs(rx * dy - ry * dx) / (rLen * dist) : 0;

          // Priority 1: Circular dial twist ONLY when clearly intended (center sticker, preview face arrow, or deliberate mouse circular drag)
          const allowDial =
            facingDot > 0.35 &&
            (isCenterSticker ||
              (matchesPreviewFace && rLen > 20 && tangentScore > 0.7) ||
              (e.pointerType !== 'touch' && rLen > 26 && tangentScore > 0.8));
          if (allowDial) {
            const axis: 'x' | 'y' | 'z' =
              Math.abs(d.hitNormal.x) > 0.5 ? 'x' : Math.abs(d.hitNormal.y) > 0.5 ? 'y' : 'z';
            const layer = Math.round(d.hitNormal[axis]);
            const slice = sliceToFace(axis, layer);
            if (slice) {
              d.centerPxX = centerPx.x;
              d.centerPxY = centerPx.y;
              d.angleSign = layer;
              d.prevDialAngle = Math.atan2(-(d.startY - centerPx.y), d.startX - centerPx.x);
              d.accumRawAngle = 0;
              d.lastNotch = 0;
              lockDragToFace(d, slice.face, axis, layer, slice.cwSign, 'dial');
            }
          }

          // Priority 2: Pure linear swipe locked strictly to the nearest valid 3D tangent axis
          if (d.mode === 'pending') {
            const t1 = t1Check;
            const t2 = t2Check;

            const p0 = projectToScreen(d.hitPoint, camera, rect);
            const p1 = projectToScreen(d.hitPoint.clone().addScaledVector(t1, 0.55), camera, rect);
            const p2 = projectToScreen(d.hitPoint.clone().addScaledVector(t2, 0.55), camera, rect);

            const v1x = p1.x - p0.x;
            const v1y = p1.y - p0.y;
            const l1 = Math.hypot(v1x, v1y) || 1;
            const v2x = p2.x - p0.x;
            const v2y = p2.y - p0.y;
            const l2 = Math.hypot(v2x, v2y) || 1;

            const s1 = Math.abs((dx * v1x + dy * v1y) / (dist * l1));
            const s2 = Math.abs((dx * v2x + dy * v2y) / (dist * l2));

            const candidates =
              s1 >= s2
                ? [
                    { t: t1, ux: v1x / l1, uy: v1y / l1, pxPerUnit: l1 / 0.55, score: s1 },
                    { t: t2, ux: v2x / l2, uy: v2y / l2, pxPerUnit: l2 / 0.55, score: s2 },
                  ]
                : [
                    { t: t2, ux: v2x / l2, uy: v2y / l2, pxPerUnit: l2 / 0.55, score: s2 },
                    { t: t1, ux: v1x / l1, uy: v1y / l1, pxPerUnit: l1 / 0.55, score: s1 },
                  ];

            let chosen = false;
            for (let i = 0; i < candidates.length; i++) {
              const cand = candidates[i];
              // Never silently hijack a middle-row swipe onto the perpendicular column unless clearly aimed that way
              if (i === 1 && cand.score < 0.78) continue;
              const rotAxis = new THREE.Vector3().crossVectors(d.hitNormal, cand.t);
              const axis: 'x' | 'y' | 'z' =
                Math.abs(rotAxis.x) > 0.5 ? 'x' : Math.abs(rotAxis.y) > 0.5 ? 'y' : 'z';
              const layer = Math.round(d.hitCubie.homeCoords[axis]);
              const slice = sliceToFace(axis, layer);
              if (slice) {
                d.screenDirX = cand.ux;
                d.screenDirY = cand.uy;
                const scaleFactor = e.pointerType === 'touch' ? 1.12 : 1.32;
                d.pxPerRad = Math.max(46, cand.pxPerUnit * scaleFactor);
                d.angleSign = Math.sign(rotAxis[axis]) || 1;
                d.accumRawAngle = 0;
                d.lastNotch = 0;
                lockDragToFace(d, slice.face, axis, layer, slice.cwSign, 'swipe');
                chosen = true;
                break;
              }
            }

            // No valid outer slice matched -> gracefully release back to camera orbit
            if (!chosen) {
              drag = null;
              clearTouchVisuals();
              try {
                renderer.domElement.releasePointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              controls.enabled = true;
              setCanvasCursor('default');
              onLockStateChangeRef.current?.({ mode: 'idle', face: null });
              return;
            }
          }
        }

        const dtSec = Math.max(0.008, (now - d.lastTime) / 1000);
        const prevAngle = d.currentAngle;

        if (d.mode === 'dial') {
          const curDial = Math.atan2(-(e.clientY - d.centerPxY), e.clientX - d.centerPxX);
          let delta = curDial - d.prevDialAngle;
          if (delta > Math.PI) delta -= Math.PI * 2;
          if (delta < -Math.PI) delta += Math.PI * 2;
          d.prevDialAngle = curDial;
          d.accumRawAngle += delta * d.angleSign;
        } else {
          const projPx = dx * d.screenDirX + dy * d.screenDirY;
          d.accumRawAngle = (projPx / d.pxPerRad) * d.angleSign;
        }

        // Clamp comfortably past half-turn so double turns feel great without wild spinning
        const clampedRaw = THREE.MathUtils.clamp(d.accumRawAngle, -Math.PI * 1.15, Math.PI * 1.15);
        const detented = applyMagneticDetent(clampedRaw);
        d.currentAngle = detented;
        d.velocity = THREE.MathUtils.lerp(d.velocity, (detented - prevAngle) / dtSec, 0.45);
        d.lastTime = now;
        d.lastX = e.clientX;
        d.lastY = e.clientY;

        const notch = Math.round(detented / (Math.PI / 2));
        if (notch !== d.lastNotch) {
          d.lastNotch = notch;
          onSliceDetentRef.current?.();
          try {
            navigator.vibrate?.(6);
          } catch {
            // ignore unsupported haptics
          }
        }

        // Update live 3D orbital track ring, grab handle knob, color feedback, and mobile HUD badge
        const absAngle = Math.abs(detented);
        let rawQ = 0;
        if (absAngle >= DOUBLE_ANGLE_RAD) rawQ = Math.sign(detented) * 2;
        else if (absAngle >= COMMIT_ANGLE_RAD) rawQ = Math.sign(detented);

        let guideColor = TOUCH_COLOR_NEUTRAL; // pearl silver while pulling inside cancel zone
        let hudTone: 'neutral' | 'commit' | 'warn' = 'neutral';
        let hudNotation = d.face ?? '';
        let hudDir = rawQ === 0 ? 'Release to cancel' : '';
        let hudHint = d.axis ? `Axis ${d.axis.toUpperCase()} locked` : 'Axis locked';

        if (d.face && rawQ !== 0) {
          const turns: 1 | -1 | 2 = Math.abs(rawQ) === 2 ? 2 : (rawQ * d.cwSign > 0 ? 1 : -1);
          const candidate = buildMoveNotation(d.face, turns);
          hudNotation = candidate;
          hudDir = turns === 2 ? '180°' : turns === 1 ? '90° CW ↻' : '90° CCW ↺';

          const expected = previewMoveRef.current;
          if (expected) {
            const expParsed = parseMove(expected);
            const matches =
              candidate === expected ||
              (expParsed?.turns === 2 && d.face === expParsed.face);
            if (matches) {
              guideColor = TOUCH_COLOR_COMMIT;
              hudTone = 'commit';
              hudHint = `Matches ${expected}`;
            } else {
              guideColor = TOUCH_COLOR_WARN;
              hudTone = 'warn';
              hudHint = `Expected ${expected}`;
            }
          } else {
            guideColor = TOUCH_COLOR_COMMIT;
            hudTone = 'commit';
            hudHint = 'Release to turn';
          }
        }

        if (dragGuide) {
          updateDragGuideState(dragGuide, detented, guideColor, rawQ !== 0);
        }
        if (d.face && d.axis) {
          emitDragHud({
            mode: 'turning',
            face: d.face,
            axisLabel: d.axis.toUpperCase(),
            notation: hudNotation,
            direction: hudDir,
            tone: hudTone,
            hint: hudHint,
          });
        }

        if (d.pivot && d.axisVec) {
          d.pivot.setRotationFromAxisAngle(d.axisVec, detented);
          requestRender();
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        activePointers.delete(e.pointerId);

        if (!drag || e.pointerId !== drag.pointerId) return;
        const d = drag;
        drag = null;

        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }

        // Short tap without turning -> trigger optional sticker click
        if (d.mode === 'pending') {
          clearTouchVisuals();
          controls.enabled = true;
          setCanvasCursor('grab');
          onLockStateChangeRef.current?.({ mode: 'idle', face: null });
          const dist = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
          if (dist <= 8 && onStickerClickRef.current && d.hitFaceletIndex >= 0) {
            onStickerClickRef.current(d.hitFaceletIndex);
          }
          requestRender();
          return;
        }

        clearTouchVisuals();

        const face = d.face;
        const pivot = d.pivot;
        const axisVec = d.axisVec;
        const layerCubies = d.layerCubies;
        if (!face || !pivot || !axisVec) {
          controls.enabled = true;
          setCanvasCursor('grab');
          onLockStateChangeRef.current?.({ mode: 'idle', face: null });
          requestRender();
          return;
        }

        const curAngle = d.currentAngle;
        const absAngle = Math.abs(curAngle);
        const velSameDir = Math.sign(d.velocity) === Math.sign(curAngle);

        let rawQ = 0;
        if (absAngle >= DOUBLE_ANGLE_RAD) {
          rawQ = Math.sign(curAngle) * 2;
        } else if (absAngle >= COMMIT_ANGLE_RAD || (velSameDir && Math.abs(d.velocity) >= 1.8 && absAngle >= 0.22)) {
          rawQ = Math.sign(curAngle);
        }

        let accept = false;
        let finalNotation: string | null = null;
        let targetAngle = 0;

        if (rawQ !== 0) {
          const turns: 1 | -1 | 2 =
            Math.abs(rawQ) === 2 ? 2 : (rawQ * d.cwSign > 0 ? 1 : -1);
          const candidate = buildMoveNotation(face, turns);
          const decision = onSliceTurnDecisionRef.current?.(candidate);
          if (!decision || decision.accept) {
            accept = true;
            const resolvedTurns = decision?.overrideTurns ?? turns;
            finalNotation = buildMoveNotation(face, resolvedTurns);
            if (resolvedTurns === 2) {
              targetAngle = (Math.sign(curAngle) || 1) * Math.PI;
            } else {
              targetAngle = resolvedTurns * d.cwSign * (Math.PI / 2);
            }
          }
        }

        const distLeft = Math.abs(targetAngle - curAngle);
        const snapDuration = THREE.MathUtils.clamp(95 + distLeft * 110, 95, 220);

        activeTurn = {
          pivot,
          cubies: layerCubies,
          axisVec,
          startAngle: curAngle,
          targetAngle,
          elapsed: 0,
          duration: snapDuration,
          resolve: () => {
            if (previewArrow) previewArrow.visible = true;
            controls.enabled = true;
            setCanvasCursor('grab');
            onLockStateChangeRef.current?.({ mode: 'idle', face: null });
            if (accept && finalNotation) {
              try {
                navigator.vibrate?.(10);
              } catch {
                // ignore unsupported haptics
              }
              onSliceTurnCommitRef.current?.(finalNotation);
            }
          },
        };
        lastTickTime = performance.now();
        requestRender();
      };

      const onPointerCancel = (e: PointerEvent) => {
        activePointers.delete(e.pointerId);
        if (drag && e.pointerId === drag.pointerId) {
          cancelActiveDrag();
        }
      };

      if (!isMini) {
        renderer.domElement.style.touchAction = 'none';
        renderer.domElement.addEventListener('pointerdown', onPointerDown, { capture: true });
        renderer.domElement.addEventListener('pointermove', onPointerMove);
        renderer.domElement.addEventListener('pointerup', onPointerUp);
        renderer.domElement.addEventListener('pointercancel', onPointerCancel);
      }

      // Resize observer for fluid container layouts (keeps cube centered & sized on phones/tablets)
      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const w = entry.contentRect.width;
          const h = entry.contentRect.height;
          if (w > 0 && h > 0) {
            const prevDefault = effectiveDefaultRadius;
            viewW = w;
            viewH = h;
            curInsetScale = computeInsetPull(w, h, curInsetTop, curInsetBottom, curInsetRight);
            aspectScale = (isMini ? 1.0 : getViewportScale(w, h)) * curInsetScale;
            effectiveDefaultRadius = baseCamRadius * aspectScale;
            controls.minDistance = (isMini ? baseCamRadius * 0.8 : BASE_MIN_DISTANCE) * aspectScale;
            controls.maxDistance = Math.max(BASE_MAX_DISTANCE, effectiveDefaultRadius * 1.45);
            // Smoothly adjust camera distance proportionally if viewport orientation/aspect changed
            const curDist = camera.position.length();
            if (prevDefault > 0 && curDist > 0) {
              const nextDist = THREE.MathUtils.clamp(
                curDist * (effectiveDefaultRadius / prevDefault),
                controls.minDistance,
                controls.maxDistance,
              );
              camera.position.setLength(nextDist);
            }
            applyProjection(w, h);
            renderer.setSize(w, h);
            controls.update();
            renderer.render(scene, camera);
          }
        }
      });
      ro.observe(container);

      const setViewInsets = (topPx: number, bottomPx: number, rightPx: number, immediate = false) => {
        if (isMini) return;
        curInsetTop = topPx;
        curInsetBottom = bottomPx;
        curInsetRight = rightPx;
        const nextX = rightPx * 0.5;
        const nextY = (bottomPx - topPx) * 0.5;
        const nextScale = computeInsetPull(viewW, viewH, topPx, bottomPx, rightPx);
        if (immediate) {
          const prevScale = curInsetScale;
          curViewX = nextX;
          curViewY = nextY;
          curInsetScale = nextScale;
          viewInsetActive = false;
          aspectScale = getViewportScale(viewW, viewH) * curInsetScale;
          effectiveDefaultRadius = baseCamRadius * aspectScale;
          controls.minDistance = BASE_MIN_DISTANCE * aspectScale;
          controls.maxDistance = Math.max(BASE_MAX_DISTANCE, effectiveDefaultRadius * 1.45);
          if (prevScale > 0) {
            camera.position.setLength(
              THREE.MathUtils.clamp(
                camera.position.length() * (curInsetScale / prevScale),
                controls.minDistance,
                controls.maxDistance,
              ),
            );
          }
          applyProjection(viewW, viewH);
          controls.update();
          requestRender();
          return;
        }
        if (
          Math.abs(goalViewX - nextX) < 0.5 &&
          Math.abs(goalViewY - nextY) < 0.5 &&
          Math.abs(goalInsetScale - nextScale) < 0.005
        ) {
          return;
        }
        startViewX = curViewX;
        startViewY = curViewY;
        goalViewX = nextX;
        goalViewY = nextY;
        startInsetScale = curInsetScale;
        goalInsetScale = nextScale;
        viewInsetElapsed = 0;
        viewInsetActive = true;
        lastTickTime = performance.now();
        requestRender();
      };

      const applyTheme = (nextTheme: StudioThemeOption) => {
        if (isMini) {
          requestRender();
          return;
        }
        scene.background = nextTheme.hasKineticBackdrop
          ? null
          : new THREE.Color(nextTheme.sceneBg);
        scene.fog = null;
        const oldShadow = shadowTex;
        shadowTex = createContactShadowTexture(nextTheme.isDark);
        shadowPlaneMat.map = shadowTex;
        shadowPlaneMat.needsUpdate = true;
        oldShadow.dispose();
        requestRender();
      };

      const applyLighting = (enabled: boolean) => {
        ambient.visible = enabled;
        hemiLight.visible = enabled;
        keyLight.visible = enabled;
        rimLight.visible = enabled;
        fillLight.visible = enabled;
        if (enabled) {
          updateStudioLights();
        }

        const targetBodyMat = enabled ? bodyMat : bodyMatFlat;
        for (const bm of bodyMeshes) {
          bm.material = targetBodyMat;
        }
        coreSphere.material = enabled ? coreMat : coreMatFlat;
        const targetAxleMat = enabled ? axleMat : axleMatFlat;
        axleX.material = targetAxleMat;
        axleY.material = targetAxleMat;
        axleZ.material = targetAxleMat;

        const useLetters = showLettersRef.current;
        const state = faceletsRef.current;
        const ids = stickerIdsRef.current;
        for (const c of cubies) {
          for (const s of c.stickers) {
            const color = state[s.faceletIndex] ?? null;
            const homeId = ids ? (ids[s.faceletIndex] ?? s.faceletIndex) : s.faceletIndex;
            s.mesh.material = getStickerMaterial(color, useLetters, homeId);
          }
        }

        if (previewArrow && previewMoveRef.current) {
          cubeRoot.remove(previewArrow);
          disposeGroup(previewArrow);
          previewArrow = buildMoveArrowGroup(previewMoveRef.current, enabled);
          if (previewArrow) cubeRoot.add(previewArrow);
        }

        const shadowFade = !isMini && enabled ? THREE.MathUtils.smoothstep(camera.position.y, -0.2, 1.2) : 0;
        shadowPlaneMat.opacity = 0.9 * shadowFade;
        shadowPlane.visible = shadowFade > 0.01;
        requestRender();
      };

      const replaceSkinTextures = (nextMap: Map<number, THREE.CanvasTexture>) => {
        const oldMap = skinTexMapRef.current;
        skinTexMapRef.current = nextMap;
        skinVersionRef.current += 1;
        // Re-apply facelets FIRST so no mesh holds a disposed skin material/texture
        applyFacelets(faceletsRef.current);
        skinMatCache.forEach((m) => m.dispose());
        skinMatCache.clear();
        oldMap.forEach((t) => t.dispose());
      };

      // Unused quaternion reference prevention
      _quatA.identity();

      apiRef.current = {
        applyFacelets,
        applyTheme,
        applyLighting,
        replaceSkinTextures,
        getMaxAnisotropy: () => maxAniso,
        setPreviewArrow,
        setViewInsets,
        animateMove,
        focusFace,
        focusBack,
        resetCamera,
        snapToState,
      };

      applyLighting(lighting3DRef.current);
      applyFacelets(faceletsRef.current);
      if (initialFaceRef.current) {
        focusFace(initialFaceRef.current, true);
      } else if (isMini && previewMoveRef.current) {
        const parsedInit = parseMove(previewMoveRef.current);
        if (parsedInit) focusFace(parsedInit.face, true);
      }
      if (previewMoveRef.current) {
        setPreviewArrow(previewMoveRef.current);
      }
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      requestRender();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        ro.disconnect();
        controls.dispose();
        if (!isMini) {
          renderer.domElement.removeEventListener('pointerdown', onPointerDown, { capture: true });
          renderer.domElement.removeEventListener('pointermove', onPointerMove);
          renderer.domElement.removeEventListener('pointerup', onPointerUp);
          renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
        }
        renderer.domElement.removeEventListener('webglcontextlost', onLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
        if (previewArrow) disposeGroup(previewArrow);
        clearTouchVisuals();
        bodyGeo.dispose();
        bodyMat.dispose();
        bodyMatFlat.dispose();
        tileGeo.dispose();
        coreGeo.dispose();
        coreMat.dispose();
        coreMatFlat.dispose();
        axleGeo.dispose();
        axleMat.dispose();
        axleMatFlat.dispose();
        shadowPlaneGeo.dispose();
        shadowPlaneMat.dispose();
        shadowTex.dispose();
        stickerMatCache.forEach((m) => m.dispose());
        skinMatCache.forEach((m) => m.dispose());
        skinTexMapRef.current.forEach((t) => t.dispose());
        skinTexMapRef.current = new Map();
        letterTexCache.forEach((t) => t.dispose());
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
        apiRef.current = null;
      };
    }, []);

    return (
      <div className={`relative w-full h-full ${className}`}>
        <div ref={mountRef} className="w-full h-full" />
        {!mini && dragHud && (
          <div className="pointer-events-none absolute top-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-20 flex justify-center">
            <div
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium shadow-lg ${
                dragHud.tone === 'commit'
                  ? 'border-amber-400/55 bg-[#221d12]/92 text-amber-100'
                  : dragHud.tone === 'warn'
                  ? 'border-rose-400/55 bg-[#261419]/92 text-rose-100'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)]/95 text-[var(--studio-ink)]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  dragHud.tone === 'commit'
                    ? 'bg-amber-300'
                    : dragHud.tone === 'warn'
                    ? 'bg-rose-400'
                    : 'bg-slate-300'
                }`}
              />
              <span className="font-mono font-bold tabular-nums">{dragHud.notation}</span>
              {dragHud.direction && (
                <span className="font-mono text-[11px] opacity-85 tabular-nums whitespace-nowrap">
                  {dragHud.direction}
                </span>
              )}
              <span className="text-[11px] opacity-75 whitespace-nowrap">· {dragHud.hint}</span>
            </div>
          </div>
        )}
        {contextLost && (
          <div className="absolute inset-0 flex items-center justify-center bg-[var(--studio-canvas)] text-[var(--studio-ink-muted)] text-sm">
            {t.webglLost}
          </div>
        )}
      </div>
    );
  },
);

Cube3D.displayName = 'Cube3D';
