import * as THREE from 'three';
import { COLORS, FACE_META, FACE_OFFSET, type FaceKey } from './types';

export type SkinFrameStyle = 'rim' | 'photo';
export type FacePhotoMode = 'fill' | 'tile';

export interface CubeSkinState {
  /** Single photo mapped seamlessly across the Recenter 3 faces: Top (W/U), Front-left (G/F), Right (R/R). */
  frontGroup?: string;
  /** Single photo mapped seamlessly across the Back 3 faces: Bottom (Y/D), Back (B/B), Left (O/L). */
  backGroup?: string;
  /** Optional individual per-color/face photo overrides. */
  faces?: Partial<Record<FaceKey, string>>;
  /** 'rim' adds a crisp color border around each tile so the cube remains easy to read & solve. */
  frameStyle: SkinFrameStyle;
  /** 'fill' spreads a per-color photo across all 9 stickers of that face; 'tile' repeats the photo on each individual sticker tile. */
  faceMode: FacePhotoMode;
}

export const DEFAULT_SKIN_STATE: CubeSkinState = {
  frameStyle: 'rim',
  faceMode: 'fill',
};

export const FRONT_GROUP_FACES: FaceKey[] = ['U', 'F', 'R'];
export const BACK_GROUP_FACES: FaceKey[] = ['D', 'B', 'L'];

export const SKIN_STORAGE_KEY = 'ayeescube_cube_skins_v1';

export function hasAnySkin(skin: CubeSkinState): boolean {
  return Boolean(
    skin.frontGroup ||
      skin.backGroup ||
      (skin.faces && Object.values(skin.faces).some(Boolean)),
  );
}

export function loadSavedSkins(): CubeSkinState {
  try {
    const raw = localStorage.getItem(SKIN_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SKIN_STATE };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SKIN_STATE };
    return {
      frontGroup: typeof parsed.frontGroup === 'string' ? parsed.frontGroup : undefined,
      backGroup: typeof parsed.backGroup === 'string' ? parsed.backGroup : undefined,
      faces: parsed.faces && typeof parsed.faces === 'object' ? parsed.faces : undefined,
      frameStyle: parsed.frameStyle === 'photo' ? 'photo' : 'rim',
      faceMode: parsed.faceMode === 'tile' ? 'tile' : 'fill',
    };
  } catch {
    return { ...DEFAULT_SKIN_STATE };
  }
}

export function saveSkins(skin: CubeSkinState): void {
  try {
    localStorage.setItem(SKIN_STORAGE_KEY, JSON.stringify(skin));
  } catch {
    // ignore quota/storage errors
  }
}

/** Downscale uploaded image cleanly to a compact JPEG data URL safe for localStorage & WebGL. */
export function resizeImageFileToDataUrl(file: File, maxDim = 768): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable');
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
        resolve(dataUrl);
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read image file'));
    };
    img.src = url;
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load skin image'));
    img.src = src;
  });
}

/** Draw a textured triangle from source image space to destination canvas space via exact affine solve. */
function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  sx0: number,
  sy0: number,
  sx1: number,
  sy1: number,
  sx2: number,
  sy2: number,
  dx0: number,
  dy0: number,
  dx1: number,
  dy1: number,
  dx2: number,
  dy2: number,
): void {
  const denom = sx0 * (sy1 - sy2) - sy0 * (sx1 - sx2) + (sx1 * sy2 - sx2 * sy1);
  if (Math.abs(denom) < 1e-6) return;

  const a = (dx0 * (sy1 - sy2) - sy0 * (dx1 - dx2) + (dx1 * sy2 - dx2 * sy1)) / denom;
  const b = (dy0 * (sy1 - sy2) - sy0 * (dy1 - dy2) + (dy1 * sy2 - dy2 * sy1)) / denom;
  const c = (sx0 * (dx1 - dx2) - dx0 * (sx1 - sx2) + (sx1 * dx2 - sx2 * dx1)) / denom;
  const d = (sx0 * (dy1 - dy2) - dy0 * (sx1 - sx2) + (sx1 * dy2 - sx2 * dy1)) / denom;
  const e =
    (sx0 * (sy1 * dx2 - sy2 * dx1) -
      sy0 * (sx1 * dx2 - sx2 * dx1) +
      dx0 * (sx1 * sy2 - sx2 * sy1)) /
    denom;
  const f =
    (sx0 * (sy1 * dy2 - sy2 * dy1) -
      sy0 * (sx1 * dy2 - sx2 * dy1) +
      dy0 * (sx1 * sy2 - sx2 * sy1)) /
    denom;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(dx0, dy0);
  ctx.lineTo(dx1, dy1);
  ctx.lineTo(dx2, dy2);
  ctx.closePath();
  ctx.clip();
  ctx.setTransform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

const CUBIE_STEP = 1.03;
const TILE_OFFSET = 0.494;
const TILE_HALF = 0.84 / 2;

/** World-space corner coordinates of sticker `(face, row, col)` matching Cube3D tile orientation. */
function getStickerWorldCorners(face: FaceKey, row: number, col: number): {
  tl: THREE.Vector3;
  tr: THREE.Vector3;
  bl: THREE.Vector3;
  br: THREE.Vector3;
} {
  // Compute cubie home center (x, y, z) consistent with cubieNormalToFaceletIndex
  let cx = 0;
  let cy = 0;
  let cz = 0;
  let rotX = 0;
  let rotY = 0;
  let nx = 0;
  let ny = 0;
  let nz = 0;

  switch (face) {
    case 'U':
      ny = 1;
      cx = col - 1;
      cy = 1;
      cz = row - 1;
      rotX = -Math.PI / 2;
      break;
    case 'D':
      ny = -1;
      cx = col - 1;
      cy = -1;
      cz = 1 - row;
      rotX = Math.PI / 2;
      break;
    case 'R':
      nx = 1;
      cx = 1;
      cy = 1 - row;
      cz = 1 - col;
      rotY = Math.PI / 2;
      break;
    case 'L':
      nx = -1;
      cx = -1;
      cy = 1 - row;
      cz = col - 1;
      rotY = -Math.PI / 2;
      break;
    case 'F':
      nz = 1;
      cx = col - 1;
      cy = 1 - row;
      cz = 1;
      break;
    case 'B':
      nz = -1;
      cx = 1 - col;
      cy = 1 - row;
      cz = -1;
      rotY = Math.PI;
      break;
  }

  const center = new THREE.Vector3(
    cx * CUBIE_STEP + nx * TILE_OFFSET,
    cy * CUBIE_STEP + ny * TILE_OFFSET,
    cz * CUBIE_STEP + nz * TILE_OFFSET,
  );
  const euler = new THREE.Euler(rotX, rotY, 0, 'XYZ');
  const toWorld = (lx: number, ly: number) =>
    new THREE.Vector3(lx, ly, 0).applyEuler(euler).add(center);

  return {
    tl: toWorld(-TILE_HALF, TILE_HALF),
    tr: toWorld(TILE_HALF, TILE_HALF),
    bl: toWorld(-TILE_HALF, -TILE_HALF),
    br: toWorld(TILE_HALF, -TILE_HALF),
  };
}

function drawColorRim(ctx: CanvasRenderingContext2D, size: number, colorHex: string): void {
  const border = Math.round(size * 0.085);
  ctx.save();
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = border * 2;
  ctx.strokeRect(0, 0, size, size);
  ctx.restore();
}

/**
 * Slice a single uploaded photo cleanly across the 3 visible faces of a view
 * (`U,F,R` for Recenter/Front, or `D,B,L` for Back) in exact orthographic projection
 * so the 27 stickers fuse into one unbroken photograph from that camera angle.
 */
async function sliceGroupPhoto(
  dataUrl: string,
  faces: FaceKey[],
  viewDir: THREE.Vector3,
  tileSize: number,
  frameStyle: SkinFrameStyle,
): Promise<Map<number, HTMLCanvasElement>> {
  const img = await loadHtmlImage(dataUrl);
  const out = new Map<number, HTMLCanvasElement>();

  const forward = viewDir.clone().normalize();
  // Use a stable world up reference (fallback keeps back view right-side-up instead of inverted!)
  const worldUp = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(worldUp, forward).normalize();
  const up = new THREE.Vector3().crossVectors(forward, right).normalize();

  // Compute exact 2D bounds of the 27 visible stickers
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const cornersByIdx = new Map<number, ReturnType<typeof getStickerWorldCorners>>();
  for (const face of faces) {
    const base = FACE_OFFSET[face];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const idx = base + r * 3 + c;
        const corners = getStickerWorldCorners(face, r, c);
        cornersByIdx.set(idx, corners);
        for (const p of [corners.tl, corners.tr, corners.bl, corners.br]) {
          const px = p.dot(right);
          const py = p.dot(up);
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
      }
    }
  }

  const spanX = Math.max(1e-4, maxX - minX);
  const spanY = Math.max(1e-4, maxY - minY);

  // Center-crop image aspect ratio to match the exact 3-face silhouette aspect (zero stretching!)
  const imgW = img.naturalWidth;
  const imgH = img.naturalHeight;
  const imgAspect = imgW / imgH;
  const boxAspect = spanX / spanY;
  let cropW = imgW;
  let cropH = imgH;
  let cropX = 0;
  let cropY = 0;
  if (imgAspect > boxAspect) {
    cropW = imgH * boxAspect;
    cropX = (imgW - cropW) / 2;
  } else {
    cropH = imgW / boxAspect;
    cropY = (imgH - cropH) / 2;
  }

  const toImgPt = (p: THREE.Vector3) => ({
    x: cropX + ((p.dot(right) - minX) / spanX) * cropW,
    y: cropY + (1 - (p.dot(up) - minY) / spanY) * cropH,
  });

  for (const face of faces) {
    const base = FACE_OFFSET[face];
    const rimHex = COLORS[FACE_META[face].defaultColor].hex;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const idx = base + r * 3 + c;
        const corners = cornersByIdx.get(idx)!;
        const pTL = toImgPt(corners.tl);
        const pTR = toImgPt(corners.tr);
        const pBL = toImgPt(corners.bl);
        const pBR = toImgPt(corners.br);

        const canvas = document.createElement('canvas');
        canvas.width = tileSize;
        canvas.height = tileSize;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = rimHex;
        ctx.fillRect(0, 0, tileSize, tileSize);

        // Two-triangle exact affine warp from source photo onto this rounded sticker's canvas
        drawTexturedTriangle(
          ctx,
          img,
          pTL.x,
          pTL.y,
          pTR.x,
          pTR.y,
          pBR.x,
          pBR.y,
          0,
          0,
          tileSize,
          0,
          tileSize,
          tileSize,
        );
        drawTexturedTriangle(
          ctx,
          img,
          pTL.x,
          pTL.y,
          pBR.x,
          pBR.y,
          pBL.x,
          pBL.y,
          0,
          0,
          tileSize,
          tileSize,
          0,
          tileSize,
        );

        if (frameStyle === 'rim') {
          drawColorRim(ctx, tileSize, rimHex);
        }
        out.set(idx, canvas);
      }
    }
  }

  return out;
}

/**
 * Render a square-cropped photo onto one face's 9 stickers either spread 3×3 across the whole face (`'fill'`)
 * or repeated inside every individual sticker tile (`'tile'`).
 */
async function sliceSingleFacePhoto(
  dataUrl: string,
  face: FaceKey,
  tileSize: number,
  frameStyle: SkinFrameStyle,
  faceMode: FacePhotoMode,
): Promise<Map<number, HTMLCanvasElement>> {
  const img = await loadHtmlImage(dataUrl);
  const out = new Map<number, HTMLCanvasElement>();
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const sx0 = (img.naturalWidth - side) / 2;
  const sy0 = (img.naturalHeight - side) / 2;
  const cell = side / 3;
  const base = FACE_OFFSET[face];
  const rimHex = COLORS[FACE_META[face].defaultColor].hex;

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const idx = base + r * 3 + c;
      const canvas = document.createElement('canvas');
      canvas.width = tileSize;
      canvas.height = tileSize;
      const ctx = canvas.getContext('2d')!;
      if (faceMode === 'tile') {
        ctx.drawImage(img, sx0, sy0, side, side, 0, 0, tileSize, tileSize);
      } else {
        ctx.drawImage(
          img,
          sx0 + c * cell,
          sy0 + r * cell,
          cell,
          cell,
          0,
          0,
          tileSize,
          tileSize,
        );
      }
      if (frameStyle === 'rim') {
        drawColorRim(ctx, tileSize, rimHex);
      }
      out.set(idx, canvas);
    }
  }

  return out;
}

/** Build all home-sticker CanvasTextures (keyed by home sticker index 0..53) from the active skin state. */
export async function buildSkinTextureMap(
  skin: CubeSkinState,
  defaultCamDir: THREE.Vector3,
  tileSize = 128,
): Promise<Map<number, THREE.CanvasTexture>> {
  const canvases = new Map<number, HTMLCanvasElement>();

  if (skin.frontGroup) {
    const front = await sliceGroupPhoto(
      skin.frontGroup,
      FRONT_GROUP_FACES,
      defaultCamDir,
      tileSize,
      skin.frameStyle,
    );
    front.forEach((cv, k) => canvases.set(k, cv));
  }

  if (skin.backGroup) {
    // Flip direction cleanly while keeping worldUp upright (horizontal 180° around Y + gentle downward look for Yellow D)
    const backDir = defaultCamDir.clone().negate();
    const back = await sliceGroupPhoto(
      skin.backGroup,
      BACK_GROUP_FACES,
      backDir,
      tileSize,
      skin.frameStyle,
    );
    back.forEach((cv, k) => canvases.set(k, cv));
  }

  if (skin.faces) {
    const faceMode = skin.faceMode ?? 'fill';
    for (const face of Object.keys(skin.faces) as FaceKey[]) {
      const url = skin.faces[face];
      if (!url) continue;
      const faceTiles = await sliceSingleFacePhoto(url, face, tileSize, skin.frameStyle, faceMode);
      faceTiles.forEach((cv, k) => canvases.set(k, cv));
    }
  }

  const textures = new Map<number, THREE.CanvasTexture>();
  canvases.forEach((cv, idx) => {
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    textures.set(idx, tex);
  });
  return textures;
}
