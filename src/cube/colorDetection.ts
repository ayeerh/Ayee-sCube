import {
  COLOR_ORDER,
  type CubeColor,
  type CubeColorProfile,
  type CubeFacelets,
  FACE_OFFSET,
  FACE_ORDER,
  type FaceKey,
  type Lab,
  type LightingCondition,
  type LightingEstimate,
  type LightingMode,
  type RGB,
  type ScannedFaceSample,
} from './types';

export interface HSV {
  h: number; // 0..360
  s: number; // 0..1
  v: number; // 0..1
}

interface ColorPrototype {
  lab: Lab;
  hsv: HSV;
  gOverR: number;
  gMinusB: number; // normalized 0..1
}

export type CalibratedPalette = Partial<Record<CubeColor, RGB>>;

export const DEFAULT_LIGHTING: LightingEstimate = {
  condition: 'balanced',
  label: 'Balanced light',
  avgLum: 135,
  wbGain: { r: 1, g: 1, b: 1 },
  gamma: 1,
  glareRatio: 0,
};

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, v));
}

function srgbToLinear(c: number): number {
  const v = Math.max(0, Math.min(1, c / 255));
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linearToSrgb(v: number): number {
  const c = Math.max(0, Math.min(1, v));
  const s = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return clampByte(s * 255);
}

/**
 * Physically accurate linear-light exposure + Von Kries white balance adaptation.
 * Operating in linear RGB preserves true sticker hue & G/R ratio even under extreme
 * dimming (where sRGB gamma lifts would shift Red toward Orange).
 */
export function adaptRgbForLighting(rgb: RGB, lighting: LightingEstimate): RGB {
  const isIdentity =
    Math.abs(lighting.wbGain.r - 1) < 0.01 &&
    Math.abs(lighting.wbGain.g - 1) < 0.01 &&
    Math.abs(lighting.wbGain.b - 1) < 0.01 &&
    Math.abs(lighting.gamma - 1) < 0.01;
  if (isIdentity) return rgb;

  // Gentle linear-light exposure scaling that preserves hue and saturation in dim or bright rooms
  const expGain = lighting.gamma < 1
    ? clamp(1 + (1 - lighting.gamma) * 1.65, 1.0, 1.9)
    : lighting.gamma > 1
    ? clamp(1 / (1 + (lighting.gamma - 1) * 1.15), 0.55, 1.0)
    : 1;

  let lr = srgbToLinear(rgb.r) * lighting.wbGain.r * expGain;
  let lg = srgbToLinear(rgb.g) * lighting.wbGain.g * expGain;
  let lb = srgbToLinear(rgb.b) * lighting.wbGain.b * expGain;

  // Preserve chromaticity ratio when bright highlights approach clipping
  const peak = Math.max(lr, lg, lb);
  if (peak > 1) {
    // Soft roll-off avoids collapsing Orange/Yellow/Red toward pure white
    const soft = peak / (1 + (peak - 1) * 0.65);
    const scale = Math.min(1, soft) / peak;
    lr *= scale;
    lg *= scale;
    lb *= scale;
  }

  return {
    r: linearToSrgb(lr),
    g: linearToSrgb(lg),
    b: linearToSrgb(lb),
  };
}

/** Convert sRGB (0..255) to CIELAB (D65 white point) for perceptually uniform color matching. */
export function rgbToLab(rgb: RGB): Lab {
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);

  let x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047;
  let y = r * 0.2126729 + g * 0.7151522 + b * 0.072175;
  let z = (r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = f(x);
  y = f(y);
  z = f(z);

  return {
    L: 116 * y - 16,
    a: 500 * (x - y),
    b: 200 * (y - z),
  };
}

/** Convert sRGB (0..255) to HSV (h in 0..360, s/v in 0..1). */
export function rgbToHsv(rgb: RGB): HSV {
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d > 1e-5) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }

  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

function hueDiffDeg(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

function makeProto(r: number, g: number, b: number): ColorPrototype {
  const rgb = { r, g, b };
  return {
    lab: rgbToLab(rgb),
    hsv: rgbToHsv(rgb),
    gOverR: g / Math.max(r, 1),
    gMinusB: (g - b) / 255,
  };
}

/** Reference prototypes for classic Rubik's brand / matte stickers under real webcam auto-exposure. */
const CLASSIC_PROTOS: Record<CubeColor, ColorPrototype> = {
  W: makeProto(232, 232, 228),
  Y: makeProto(238, 210, 56),
  G: makeProto(62, 158, 86),
  B: makeProto(46, 98, 194),
  R: makeProto(188, 52, 54),
  O: makeProto(232, 122, 58),
};

/** Reference prototypes tuned for fluorescent / neon stickerless speedcubes (GAN, MoYu, QiYi, YJ). */
const NEON_PROTOS: Record<CubeColor, ColorPrototype> = {
  W: makeProto(236, 236, 232),
  Y: makeProto(242, 228, 62),
  G: makeProto(86, 214, 78),
  B: makeProto(42, 118, 222),
  R: makeProto(198, 44, 52),
  O: makeProto(242, 96, 48),
};

/** Balanced auto prototypes tuned for real phone/laptop webcams (handles matte & bright speedcubes). */
const AUTO_PROTOS: Record<CubeColor, ColorPrototype> = {
  W: makeProto(234, 234, 230),
  Y: makeProto(240, 218, 56),
  G: makeProto(74, 178, 84),
  B: makeProto(44, 106, 208),
  R: makeProto(194, 48, 52),
  O: makeProto(236, 112, 54),
};

function getBaseProtos(profile: CubeColorProfile): Record<CubeColor, ColorPrototype> {
  if (profile === 'neon') return NEON_PROTOS;
  if (profile === 'classic') return CLASSIC_PROTOS;
  return AUTO_PROTOS;
}

export function labDistance(p: Lab, q: Lab): number {
  const dL = (p.L - q.L) * 0.62;
  const da = p.a - q.a;
  const db = p.b - q.b;
  return Math.sqrt(dL * dL + da * da + db * db);
}

export function rgbToCss(rgb: RGB): string {
  return `rgb(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)})`;
}

/**
 * Convert a scanned physical cube sticker RGB into a crisp, properly exposed hex color
 * for remapping the 3D cube model without turning dim webcam samples muddy or pale.
 */
export function normalizeScannedColorToHex(rgb: RGB, color: CubeColor): string {
  const hsv = rgbToHsv(rgb);
  let r = clampByte(rgb.r);
  let g = clampByte(rgb.g);
  let b = clampByte(rgb.b);
  if (color === 'W') {
    const lum = Math.max(210, Math.min(246, (r + g + b) / 3));
    r = lum; g = lum; b = lum;
  } else {
    // Gently lift very dim captures without clipping any channel (prevents Red shifting toward Orange)
    const targetV = color === 'Y' ? 0.92 : color === 'O' ? 0.94 : 0.84;
    if (hsv.v > 0.08 && hsv.v < targetV * 0.85) {
      const maxCh = Math.max(r, g, b, 1);
      const boost = Math.min(1.85, targetV / hsv.v, 255 / maxCh);
      r = clampByte(r * boost);
      g = clampByte(g * boost);
      b = clampByte(b * boost);
    }
  }
  const toHex = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** Sanity-check a sampled RGB before storing it in the cube's remapped real-color palette. */
export function isReasonableCalibrationSample(rgb: RGB, color: CubeColor): boolean {
  const hsv = rgbToHsv(rgb);
  if (hsv.v < 0.08) return false;
  if (color === 'W') return hsv.s < 0.28 && hsv.v > 0.35;
  return hsv.s >= 0.14;
}

function median(values: number[]): number {
  if (values.length === 0) return 128;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Sample a robust glare- and border-resistant median RGB inside the inner patch of a reticle cell.
 * Rejects specular ring-light/window glare pixels when valid colored pixels exist, plus deep seam shadows.
 */
export function samplePatchDetailed(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  cx: number,
  cy: number,
  halfSize: number,
): { rgb: RGB; glareRatio: number } {
  const x0 = Math.max(0, Math.floor(cx - halfSize));
  const x1 = Math.min(width - 1, Math.floor(cx + halfSize));
  const y0 = Math.max(0, Math.floor(cy - halfSize));
  const y1 = Math.min(height - 1, Math.floor(cy + halfSize));

  const pixels: { r: number; g: number; b: number; lum: number; s: number; v: number }[] = [];
  const step = Math.max(1, Math.floor(Math.max(x1 - x0, y1 - y0) / 14));
  let glarePixels = 0;

  for (let y = y0; y <= y1; y += step) {
    const rowOff = y * width * 4;
    for (let x = x0; x <= x1; x += step) {
      const i = rowOff + x * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const v = max / 255;
      const s = max === 0 ? 0 : (max - min) / max;
      if (v > 0.94 && s < 0.14) glarePixels++;
      pixels.push({ r, g, b, lum, s, v });
    }
  }

  if (pixels.length === 0) return { rgb: { r: 128, g: 128, b: 128 }, glareRatio: 0 };
  const glareRatio = glarePixels / pixels.length;

  // Step 1: Reject pure specular glare highlights when non-glare pixels are available
  const nonGlare = pixels.filter((p) => !(p.v > 0.94 && p.s < 0.14));
  let pool = nonGlare.length >= Math.max(4, Math.floor(pixels.length * 0.3)) ? nonGlare : pixels;

  // Step 2: Reject dark seam/bezel shadow pixels when brighter pixels are available
  const nonShadow = pool.filter((p) => p.v > 0.075);
  if (nonShadow.length >= Math.max(4, Math.floor(pool.length * 0.4))) {
    pool = nonShadow;
  }

  pool.sort((a, b) => a.lum - b.lum);
  const start = Math.floor(pool.length * 0.18);
  const end = Math.max(start + 1, Math.ceil(pool.length * 0.82));

  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  for (let i = start; i < end; i++) {
    rs.push(pool[i].r);
    gs.push(pool[i].g);
    bs.push(pool[i].b);
  }
  return {
    rgb: {
      r: median(rs),
      g: median(gs),
      b: median(bs),
    },
    glareRatio,
  };
}

/**
 * Sample a robust glare- and border-resistant median RGB inside the inner patch of a reticle cell.
 */
export function samplePatchRGB(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  cx: number,
  cy: number,
  halfSize: number,
): RGB {
  return samplePatchDetailed(data, width, height, cx, cy, halfSize).rgb;
}

/** Estimate scene white balance & exposure compensation from sampled RGBs + optional neutral background hint. */
export function estimateLightingFromRgbs(
  rgbs: RGB[],
  mode: LightingMode = 'auto',
  calibrated?: CalibratedPalette,
  glareRatio = 0,
  backgroundNeutral?: RGB | null,
): LightingEstimate {
  const lums = rgbs.map((c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b);
  const avgLum = lums.length > 0 ? lums.reduce((a, b) => a + b, 0) / lums.length : 135;
  const maxLum = lums.length > 0 ? Math.max(...lums) : 200;

  let wbGain: RGB = { r: 1, g: 1, b: 1 };
  let wbSource: 'none' | 'warm' | 'cool' | 'calibrated' = 'none';

  // Priority 1: Explicit user-calibrated White sticker (mild clamp prevents catastrophic color distortion)
  if (calibrated?.W) {
    const lr = Math.max(0.04, srgbToLinear(calibrated.W.r));
    const lg = Math.max(0.04, srgbToLinear(calibrated.W.g));
    const lb = Math.max(0.04, srgbToLinear(calibrated.W.b));
    const wHsv = rgbToHsv(calibrated.W);
    // Guard against accidentally calibrating a saturated colored sticker as White
    if (wHsv.s < 0.28) {
      const mean = (lr + lg + lb) / 3;
      const gr = clamp(mean / lr, 0.78, 1.28);
      const gg = clamp(mean / lg, 0.85, 1.22);
      const gb = clamp(mean / lb, 0.78, 1.28);
      if (Math.max(Math.abs(gr - 1), Math.abs(gb - 1)) > 0.05) {
        wbGain = { r: gr, g: gg, b: gb };
        wbSource = 'calibrated';
      }
    }
  } else if (mode === 'warm') {
    // User explicitly requested tungsten / warm bulb correction
    wbGain = { r: 0.80, g: 0.98, b: 1.48 };
    wbSource = 'warm';
  } else if (mode === 'cool') {
    // User explicitly requested cool blue LED correction
    wbGain = { r: 1.32, g: 1.01, b: 0.74 };
    wbSource = 'cool';
  }
  // In 'auto' mode, never guess white balance from background furniture/keyboards or glare spots!
  // (Background pixels like beige keyboards previously crushed Red & boosted Blue, turning Orange into White.)
  void backgroundNeutral;

  // Mild exposure scaling only when genuinely dark or clipped (never wash out hue/saturation)
  let gamma = 1;
  if (mode === 'dim') {
    gamma = avgLum < 68 ? 0.66 : 0.78;
  } else if (mode === 'bright') {
    gamma = 1.24;
  } else if (mode === 'auto') {
    if (avgLum < 52 && maxLum < 105) {
      gamma = clamp(0.64 + (avgLum / 52) * 0.20, 0.64, 0.84);
    } else if (avgLum < 78 && maxLum < 138) {
      gamma = clamp(0.84 + ((avgLum - 52) / 26) * 0.12, 0.84, 0.96);
    } else if (avgLum > 228 && maxLum > 248) {
      gamma = clamp(1.10 + ((avgLum - 228) / 27) * 0.18, 1.10, 1.28);
    }
  }

  let condition: LightingCondition = 'balanced';
  let label = 'Balanced light';
  if (glareRatio > 0.24) {
    condition = 'glare';
    label = 'Glare filter active';
  } else if (gamma <= 0.70 || avgLum < 58) {
    condition = 'very_dim';
    label = 'Low-light boost active';
  } else if (gamma < 0.94 || avgLum < 88) {
    condition = 'dim';
    label = 'Shadow boost active';
  } else if (gamma >= 1.12 || mode === 'bright') {
    condition = 'bright';
    label = 'Highlight control active';
  } else if (wbSource === 'warm') {
    condition = 'warm';
    label = 'Warm WB active';
  } else if (wbSource === 'cool') {
    condition = 'cool';
    label = 'Cool WB active';
  } else if (wbSource === 'calibrated') {
    condition = 'balanced';
    label = 'White-calibrated';
  }

  return {
    condition,
    label,
    avgLum,
    wbGain,
    gamma,
    glareRatio,
  };
}

/** Sample low-saturation neutral pixels outside the 3x3 cube box to detect extreme room light tint. */
function sampleBackgroundNeutral(
  ctx: CanvasRenderingContext2D,
  gridBox: { x: number; y: number; size: number },
): RGB | null {
  const { width, height } = ctx.canvas;
  if (width < 40 || height < 40) return null;
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const stepX = Math.max(4, Math.floor(width / 26));
  const stepY = Math.max(4, Math.floor(height / 20));
  const gx0 = gridBox.x - gridBox.size * 0.08;
  const gx1 = gridBox.x + gridBox.size * 1.08;
  const gy0 = gridBox.y - gridBox.size * 0.08;
  const gy1 = gridBox.y + gridBox.size * 1.08;

  let sr = 0;
  let sg = 0;
  let sb = 0;
  let count = 0;

  for (let y = stepY; y < height - stepY; y += stepY) {
    for (let x = stepX; x < width - stepX; x += stepX) {
      if (x >= gx0 && x <= gx1 && y >= gy0 && y <= gy1) continue;
      const i = (y * width + x) * 4;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (lum < 48 || lum > 240) continue;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      if (sat > 0.34) continue;
      sr += r;
      sg += g;
      sb += b;
      count++;
    }
  }

  if (count < 14) return null;
  return { r: sr / count, g: sg / count, b: sb / count };
}

/** Sample the 3x3 reticle grid from a video frame or image canvas with extreme lighting adaptation. */
export function sampleGridFromCanvas(
  ctx: CanvasRenderingContext2D,
  gridBox: { x: number; y: number; size: number },
  mirrored: boolean,
  lightingMode: LightingMode = 'auto',
  calibrated?: CalibratedPalette,
): { rgbs: RGB[]; labs: Lab[]; adaptedRgbs: RGB[]; adaptedLabs: Lab[]; lighting: LightingEstimate } {
  const { width, height } = ctx.canvas;
  const xStart = Math.max(0, Math.floor(gridBox.x));
  const yStart = Math.max(0, Math.floor(gridBox.y));
  const boxW = Math.min(width - xStart, Math.ceil(gridBox.size));
  const boxH = Math.min(height - yStart, Math.ceil(gridBox.size));

  const img = ctx.getImageData(xStart, yStart, Math.max(1, boxW), Math.max(1, boxH));
  const cell = Math.min(boxW, boxH) / 3;
  const patchHalf = Math.max(4, cell * 0.13);

  const rgbs: RGB[] = [];
  let maxGlare = 0;

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const srcCol = mirrored ? 2 - col : col;
      const cx = (srcCol + 0.5) * cell;
      const cy = (row + 0.5) * cell;
      const { rgb, glareRatio } = samplePatchDetailed(img.data, img.width, img.height, cx, cy, patchHalf);
      rgbs.push(rgb);
      if (glareRatio > maxGlare) maxGlare = glareRatio;
    }
  }

  const bgNeutral =
    lightingMode === 'auto' && !calibrated?.W ? sampleBackgroundNeutral(ctx, gridBox) : null;
  const lighting = estimateLightingFromRgbs(rgbs, lightingMode, calibrated, maxGlare, bgNeutral);
  const adaptedRgbs = rgbs.map((rgb) => adaptRgbForLighting(rgb, lighting));
  const adaptedLabs = adaptedRgbs.map(rgbToLab);
  const labs = rgbs.map(rgbToLab);

  return { rgbs, labs, adaptedRgbs, adaptedLabs, lighting };
}

/**
 * Blend two RGB samples smoothly (used when the user overrides a misread sticker so the scanner
 * learns their real physical cube dye immediately without losing prior calibration).
 */
export function blendRgb(existing: RGB | undefined, next: RGB, alpha = 0.65): RGB {
  if (!existing) return { r: next.r, g: next.g, b: next.b };
  return {
    r: existing.r * (1 - alpha) + next.r * alpha,
    g: existing.g * (1 - alpha) + next.g * alpha,
    b: existing.b * (1 - alpha) + next.b * alpha,
  };
}

/**
 * Build effective color prototypes with SYMMETRIC PAIR ANCHORING!
 *
 * Critical bug fix: when scanning faces in order (F -> R -> B -> L -> U -> D), Red (R) is scanned
 * BEFORE Orange (L). Previously, anchoring ONLY Red to the user's real webcam while leaving Orange
 * at the synthetic default caused every neon orange sticker to look closer to Red!
 *
 * Now, for confusable pairs ({R, O} and {G, Y}), passive center anchors are ONLY activated once
 * BOTH colors in the pair have been measured on the user's real cube. Explicit user calibration
 * (`calibratedPalette`) always takes immediate priority!
 */
export function buildEffectivePrototypes(
  profile: CubeColorProfile = 'auto',
  labAnchors?: Partial<Record<CubeColor, Lab>>,
  rgbAnchors?: Partial<Record<CubeColor, RGB>>,
  calibrated?: CalibratedPalette,
): { protos: Record<CubeColor, ColorPrototype>; hasAnchor: Partial<Record<CubeColor, boolean>> } {
  const base = getBaseProtos(profile);
  const protos = {} as Record<CubeColor, ColorPrototype>;
  const hasAnchor: Partial<Record<CubeColor, boolean>> = {};

  const hasRO = Boolean(rgbAnchors?.R && rgbAnchors?.O);
  const hasGY = Boolean(rgbAnchors?.G && rgbAnchors?.Y);
  const hasWY = Boolean(rgbAnchors?.W && rgbAnchors?.Y);

  const allowCenterAnchor = (c: CubeColor): boolean => {
    if (c === 'R' || c === 'O') return hasRO;
    if (c === 'G' || c === 'Y') return hasGY;
    if (c === 'W') return hasWY;
    return true;
  };

  for (const c of COLOR_ORDER) {
    // 1. Highest priority: explicit user calibration (or learned from manual override)
    if (calibrated?.[c]) {
      const rgb = calibrated[c]!;
      protos[c] = {
        lab: rgbToLab(rgb),
        hsv: rgbToHsv(rgb),
        gOverR: rgb.g / Math.max(rgb.r, 1),
        gMinusB: (rgb.g - rgb.b) / 255,
      };
      hasAnchor[c] = true;
      continue;
    }

    // 2. Passive center anchors — strictly symmetric for confusable pairs!
    if (allowCenterAnchor(c) && rgbAnchors?.[c]) {
      const rgbA = rgbAnchors[c]!;
      protos[c] = {
        lab: labAnchors?.[c] ?? rgbToLab(rgbA),
        hsv: rgbToHsv(rgbA),
        gOverR: rgbA.g / Math.max(rgbA.r, 1),
        gMinusB: (rgbA.g - rgbA.b) / 255,
      };
      hasAnchor[c] = true;
    } else {
      protos[c] = base[c];
      hasAnchor[c] = false;
    }
  }
  return { protos, hasAnchor };
}

/**
 * Multi-feature Rubik's cube sticker classifier hardened for:
 *  - Neon / fluorescent reddish-orange vs crimson red (no false red-bias traps!)
 *  - Direct Fisher/linear-axis comparison whenever BOTH R and O are measured on the user's cube
 *  - Neon / fluorescent lime-green vs yellow (via Lab a* & G/R ratio)
 *  - Warm/cool lighting white vs yellow (via saturation gating)
 */
export function classifySample(
  rgb: RGB,
  lab: Lab,
  protos: Record<CubeColor, ColorPrototype>,
  hasAnchor: Partial<Record<CubeColor, boolean>> = {},
  profile: CubeColorProfile = 'auto',
): { color: CubeColor; confidence: number; lowLightOrGlare: boolean; borderline?: 'RO' | 'GY' | 'WY' } {
  const hsv = rgbToHsv(rgb);
  const gOverR = rgb.g / Math.max(rgb.r, 1);
  const gMinusB = (rgb.g - rgb.b) / 255;
  const lowLightOrGlare = hsv.v < 0.075 || (hsv.s < 0.06 && hsv.v > 0.992);

  const bothROCalibrated = Boolean(hasAnchor.R && hasAnchor.O);

  const chroma = Math.hypot(lab.a, lab.b);
  const scores = {} as Record<CubeColor, number>;
  let bestColor: CubeColor = 'W';
  let bestScore = Infinity;
  let secondColor: CubeColor = 'Y';
  let secondScore = Infinity;

  for (const c of COLOR_ORDER) {
    const p = protos[c];
    const anchored = Boolean(hasAnchor[c]);
    const dLab = labDistance(lab, p.lab);

    let score = dLab * (anchored ? 0.9 : 0.48);

    if (c === 'W') {
      // Only treat truly low-saturation, low-chroma neutral stickers as White.
      // Prevents matte/glared Green, Orange, Blue, or Yellow stickers from collapsing to White.
      const satLimit = anchored ? Math.min(0.22, Math.max(0.14, p.hsv.s + 0.08)) : 0.16;
      const chromaLimit = anchored ? Math.min(20, Math.max(12, Math.hypot(p.lab.a, p.lab.b) + 7)) : 16;
      if (hsv.s > satLimit) {
        score += (hsv.s - satLimit) * 260;
      } else if (chroma < chromaLimit && hsv.v > 0.34) {
        score -= (satLimit - hsv.s) * 48;
      }
      if (chroma > chromaLimit) {
        score += (chroma - chromaLimit) * 2.4;
      }
      if (hsv.v < 0.3) {
        score += (0.3 - hsv.v) * 140;
      }
    } else {
      const minSat = c === 'Y' ? 0.18 : 0.14;
      if (hsv.s < minSat && chroma < 15) {
        score += (minSat - hsv.s) * 210;
      }

      const dHue = hueDiffDeg(hsv.h, p.hsv.h);
      const hueWeight = anchored ? 0.72 : c === 'R' || c === 'O' ? 1.15 : c === 'Y' ? 1.2 : c === 'G' || c === 'B' ? 1.1 : 0.9;
      score += dHue * hueWeight;

      // Neon Green vs Yellow disambiguation (G/R ratio + Lab a*)
      if (c === 'G') {
        if (!anchored) {
          if (gOverR > 1.10 && lab.a < -14) {
            score -= Math.min(34, (gOverR - 1.04) * 42);
          }
          if (lab.a < -30) {
            score -= Math.min(26, (-lab.a - 30) * 0.85);
          }
          if (gOverR < 0.92 && lab.a > -14) {
            score += 36;
          }
        }
        if (hsv.h > 178 && hsv.h < 275) score += 45;
      }

      if (c === 'Y') {
        if (!anchored) {
          if (gOverR > 1.14 || lab.a < -24) {
            score += 28 + Math.max(0, gOverR - 1.14) * 55 + Math.max(0, -lab.a - 24) * 1.1;
          }
          if (gOverR < 0.68 && hsv.s > 0.52) {
            score += 32;
          }
        }
      }

      // Red vs Orange (including clipped webcam fluorescent red-orange!)
      if (c === 'R' || c === 'O') {
        const dGB = Math.abs(gMinusB - p.gMinusB);
        const dGR = Math.abs(gOverR - p.gOverR);
        score += dGB * (anchored ? 110 : 85);
        score += dGR * (anchored ? 90 : 75);

        if (c === 'R' && !anchored && profile !== 'classic') {
          // On fluorescent cubes under auto-exposure, Red is normally slightly darker or cooler (B >= G).
          // Avoid pulling clipped bright red-orange tiles (high R, G>=45, G-B>=0.055, hue>=3.5) to Red.
          if (rgb.r >= 225 && rgb.g >= 44 && gMinusB >= 0.055 && hsv.h >= 3.5 && hsv.h <= 48) {
            score += profile === 'neon' ? 18 : 12;
          }
        }

        if (c === 'O' && !anchored) {
          if (gOverR > 0.72) score += 32; // Clearly yellow, not orange
          if (profile === 'neon') {
            if (hsv.h >= 3.5 && hsv.h <= 48 && rgb.r >= 200 && gMinusB >= 0.055 && gOverR >= 0.18) {
              score -= 18;
            }
          } else if (profile === 'auto') {
            if (hsv.h >= 3.5 && hsv.h <= 48 && rgb.r >= 225 && gMinusB >= 0.06 && gOverR >= 0.18) {
              score -= 14;
            } else if (hsv.h >= 8 && hsv.h <= 46 && gMinusB >= 0.14 && gOverR >= 0.25) {
              score -= 14;
            }
          } else {
            if (hsv.h >= 8 && hsv.h <= 46 && gMinusB >= 0.14 && gOverR >= 0.25) {
              score -= 14;
            }
          }
        }
      }

      if (c === 'B') {
        if (hsv.h > 72 && hsv.h < 170 && lab.a < -15) score += 45;
        if (gMinusB > 0.18 && rgb.g > rgb.b) score += 30;
      }
    }

    scores[c] = score;
    if (score < bestScore) {
      secondColor = bestColor;
      secondScore = bestScore;
      bestScore = score;
      bestColor = c;
    } else if (score < secondScore) {
      secondScore = score;
    }
  }

  // When BOTH Red and Orange are measured directly from the user's real cube, resolve any R/O contest
  // using exact linear-discriminant projection in (L, a, b, G/R, G-B) space!
  if (bothROCalibrated && (bestColor === 'R' || bestColor === 'O')) {
    const pR = protos.R;
    const pO = protos.O;
    // Normalize each feature difference along the real R -> O vector
    const featVec = (l: Lab, gr: number, gb: number) => [
      l.L / 22,
      l.a / 20,
      l.b / 20,
      gr / 0.12,
      gb / 0.1,
    ];
    const vR = featVec(pR.lab, pR.gOverR, pR.gMinusB);
    const vO = featVec(pO.lab, pO.gOverR, pO.gMinusB);
    const vX = featVec(lab, gOverR, gMinusB);

    let distR2 = 0;
    let distO2 = 0;
    for (let k = 0; k < 5; k++) {
      distR2 += (vX[k] - vR[k]) ** 2;
      distO2 += (vX[k] - vO[k]) ** 2;
    }
    const runnerUpNonRO = COLOR_ORDER.filter((c) => c !== 'R' && c !== 'O').reduce(
      (min, c) => Math.min(min, scores[c]),
      Infinity,
    );
    if (Math.min(scores.R, scores.O) < runnerUpNonRO) {
      bestColor = distO2 < distR2 ? 'O' : 'R';
      secondColor = bestColor === 'O' ? 'R' : 'O';
      const sep = Math.abs(Math.sqrt(distR2) - Math.sqrt(distO2));
      bestScore = Math.min(scores.R, scores.O);
      secondScore = bestScore + sep * 22;
    }
  }

  const margin = Math.max(0, secondScore - bestScore);
  const absQuality = Math.max(0, Math.min(1, 1 - bestScore / 95));
  const relQuality = Math.max(0, Math.min(1, margin / 28));
  let confidence = Math.max(0.1, Math.min(0.99, absQuality * 0.38 + relQuality * 0.62));
  if (lowLightOrGlare) {
    confidence = Math.min(confidence, 0.3);
  }

  let borderline: 'RO' | 'GY' | 'WY' | undefined;
  const pair = new Set([bestColor, secondColor]);
  if (margin < 15) {
    if (pair.has('R') && pair.has('O')) borderline = 'RO';
    else if (pair.has('G') && pair.has('Y')) borderline = 'GY';
    else if (pair.has('W') && pair.has('Y')) borderline = 'WY';
  }

  return { color: bestColor, confidence, lowLightOrGlare, borderline };
}

/** Classify a 3x3 array of RGB + Lab values. */
export function classifyFaceSamples(
  rgbs: RGB[],
  labs: Lab[],
  labAnchors?: Partial<Record<CubeColor, Lab>>,
  rgbAnchors?: Partial<Record<CubeColor, RGB>>,
  profile: CubeColorProfile = 'auto',
  calibrated?: CalibratedPalette,
): {
  colors: CubeColor[];
  confidences: number[];
  uncertain: boolean[];
  borderlines: Array<'RO' | 'GY' | 'WY' | undefined>;
} {
  const { protos, hasAnchor } = buildEffectivePrototypes(profile, labAnchors, rgbAnchors, calibrated);

  const colors: CubeColor[] = [];
  const confidences: number[] = [];
  const uncertain: boolean[] = [];
  const borderlines: Array<'RO' | 'GY' | 'WY' | undefined> = [];

  for (let i = 0; i < labs.length; i++) {
    const res = classifySample(rgbs[i], labs[i], protos, hasAnchor, profile);
    colors.push(res.color);
    confidences.push(res.confidence);
    uncertain.push(res.lowLightOrGlare || res.confidence < 0.54 || Boolean(res.borderline));
    borderlines.push(res.borderline);
  }
  return { colors, confidences, uncertain, borderlines };
}

/** Derive in-lighting Lab & RGB color prototypes from captured face centers. */
export function extractCenterAnchors(
  samples: Partial<Record<FaceKey, ScannedFaceSample>>,
  profile: CubeColorProfile = 'auto',
  calibrated?: CalibratedPalette,
): { labAnchors: Partial<Record<CubeColor, Lab>>; rgbAnchors: Partial<Record<CubeColor, RGB>> } {
  const base = getBaseProtos(profile);
  const centers: { face: FaceKey; lab: Lab; rgb: RGB; hsv: HSV; gOverR: number; gMinusB: number }[] = [];
  for (const face of FACE_ORDER) {
    const s = samples[face];
    if (s && s.labs[4] && s.rgbs[4]) {
      const rgb = s.rgbs[4];
      centers.push({
        face,
        lab: s.labs[4],
        rgb,
        hsv: rgbToHsv(rgb),
        gOverR: rgb.g / Math.max(rgb.r, 1),
        gMinusB: (rgb.g - rgb.b) / 255,
      });
    }
  }

  const labAnchors: Partial<Record<CubeColor, Lab>> = {};
  const rgbAnchors: Partial<Record<CubeColor, RGB>> = {};

  // Always seed with explicit user calibration first
  if (calibrated) {
    for (const c of COLOR_ORDER) {
      if (calibrated[c]) {
        rgbAnchors[c] = calibrated[c]!;
        labAnchors[c] = rgbToLab(calibrated[c]!);
      }
    }
  }

  if (centers.length === 0) return { labAnchors, rgbAnchors };

  // Also use the captured center's own assigned color (user already verified it in Review!)
  const usedFaces = new Set<FaceKey>();
  const usedColors = new Set<CubeColor>();
  for (const face of FACE_ORDER) {
    const s = samples[face];
    if (!s) continue;
    const assignedColor = s.colors[4];
    if (assignedColor && !usedColors.has(assignedColor) && !rgbAnchors[assignedColor]) {
      rgbAnchors[assignedColor] = s.rgbs[4];
      labAnchors[assignedColor] = s.labs[4];
      usedFaces.add(face);
      usedColors.add(assignedColor);
    }
  }

  const pairs: { face: FaceKey; color: CubeColor; lab: Lab; rgb: RGB; score: number }[] = [];
  for (const item of centers) {
    if (usedFaces.has(item.face)) continue;
    for (const c of COLOR_ORDER) {
      if (usedColors.has(c) || rgbAnchors[c]) continue;
      const p = base[c];
      let score = labDistance(item.lab, p.lab) * 0.7;
      if (c === 'W') {
        score += Math.max(0, item.hsv.s - 0.25) * 150;
      } else {
        score += hueDiffDeg(item.hsv.h, p.hsv.h) * 0.9;
        if (c === 'R' || c === 'O') {
          score += Math.abs(item.gMinusB - p.gMinusB) * 100 + Math.abs(item.gOverR - p.gOverR) * 80;
        }
        if (c === 'G' && item.lab.a < -24 && item.gOverR > 1.1) score -= 24;
        if (c === 'Y' && (item.lab.a < -24 || item.gOverR > 1.14)) score += 32;
      }
      pairs.push({ face: item.face, color: c, lab: item.lab, rgb: item.rgb, score });
    }
  }
  pairs.sort((a, b) => a.score - b.score);

  for (const p of pairs) {
    if (usedFaces.has(p.face) || usedColors.has(p.color)) continue;
    usedFaces.add(p.face);
    usedColors.add(p.color);
    labAnchors[p.color] = p.lab;
    rgbAnchors[p.color] = p.rgb;
  }

  return { labAnchors, rgbAnchors };
}

/**
 * Rebalance all 6 scanned faces enforcing exact 9 stickers per color, using the cube's real
 * center anchors + Fisher discriminant ordering between R/O and G/Y. Never overwrites manual locks!
 */
export function rebalanceAllScannedFaces(
  samples: Partial<Record<FaceKey, ScannedFaceSample>>,
  currentFacelets?: CubeFacelets,
  lockedIndices?: Set<number>,
  profile: CubeColorProfile = 'auto',
  calibrated?: CalibratedPalette,
): CubeFacelets | null {
  const allPresent = FACE_ORDER.every((f) => Boolean(samples[f]));
  if (!allPresent) return null;

  const { labAnchors, rgbAnchors } = extractCenterAnchors(samples, profile, calibrated);
  const { protos, hasAnchor } = buildEffectivePrototypes(profile, labAnchors, rgbAnchors, calibrated);

  const result: CubeFacelets = new Array(54).fill(null);
  const remaining: Record<CubeColor, number> = { W: 9, Y: 9, G: 9, B: 9, R: 9, O: 9 };

  const isLocked = (idx: number) =>
    Boolean(lockedIndices?.has(idx) && currentFacelets?.[idx]);

  for (let idx = 0; idx < 54; idx++) {
    if (isLocked(idx)) {
      const c = currentFacelets![idx]!;
      result[idx] = c;
      if (remaining[c] > 0) remaining[c]--;
    }
  }

  // Assign unlocked centers uniquely (respecting user-confirmed center color when valid!)
  const usedCenterIdx = new Set<number>();
  const usedCenterColors = new Set<CubeColor>();
  for (const face of FACE_ORDER) {
    const idx = FACE_OFFSET[face] + 4;
    if (isLocked(idx)) {
      usedCenterIdx.add(idx);
      usedCenterColors.add(result[idx]!);
      continue;
    }
    const c = samples[face]!.colors[4];
    if (c && !usedCenterColors.has(c) && remaining[c] > 0) {
      result[idx] = c;
      remaining[c]--;
      usedCenterIdx.add(idx);
      usedCenterColors.add(c);
    }
  }

  const centerPairs: { idx: number; color: CubeColor; score: number }[] = [];
  for (const face of FACE_ORDER) {
    const idx = FACE_OFFSET[face] + 4;
    if (usedCenterIdx.has(idx)) continue;
    const sample = samples[face]!;
    const rgb = sample.rgbs[4];
    const lab = sample.labs[4];
    const hsv = rgbToHsv(rgb);
    const gOverR = rgb.g / Math.max(rgb.r, 1);
    const gMinusB = (rgb.g - rgb.b) / 255;

    for (const c of COLOR_ORDER) {
      if (usedCenterColors.has(c) || remaining[c] <= 0) continue;
      const p = protos[c];
      let score = labDistance(lab, p.lab) * 0.7;
      if (c === 'W') score += Math.max(0, hsv.s - 0.25) * 150;
      else {
        score += hueDiffDeg(hsv.h, p.hsv.h) * 0.9;
        if (c === 'R' || c === 'O') {
          score += Math.abs(gMinusB - p.gMinusB) * 100 + Math.abs(gOverR - p.gOverR) * 80;
        }
        if (c === 'G' && lab.a < -24 && gOverR > 1.1) score -= 24;
        if (c === 'Y' && (lab.a < -24 || gOverR > 1.14)) score += 32;
      }
      centerPairs.push({ idx, color: c, score });
    }
  }
  centerPairs.sort((a, b) => a.score - b.score);
  for (const p of centerPairs) {
    if (usedCenterIdx.has(p.idx) || usedCenterColors.has(p.color) || remaining[p.color] <= 0) continue;
    usedCenterIdx.add(p.idx);
    usedCenterColors.add(p.color);
    result[p.idx] = p.color;
    remaining[p.color]--;
  }

  interface Candidate {
    index: number;
    costs: Record<CubeColor, number>;
    margin: number;
    lab: Lab;
    gMinusB: number;
    gOverR: number;
    roScore: number; // higher => more orange than red
  }

  // Real R -> O vector in normalized spectral+Lab space
  const pR = protos.R;
  const pO = protos.O;
  const roDir = {
    L: (pO.lab.L - pR.lab.L) / 20,
    b: (pO.lab.b - pR.lab.b) / 18,
    gr: (pO.gOverR - pR.gOverR) / 0.12,
    gb: (pO.gMinusB - pR.gMinusB) / 0.1,
  };

  const candidates: Candidate[] = [];
  for (const face of FACE_ORDER) {
    const sample = samples[face]!;
    for (let i = 0; i < 9; i++) {
      if (i === 4) continue;
      const idx = FACE_OFFSET[face] + i;
      if (isLocked(idx)) continue;

      const rgb = sample.rgbs[i];
      const lab = sample.labs[i];
      const hsv = rgbToHsv(rgb);
      const gOverR = rgb.g / Math.max(rgb.r, 1);
      const gMinusB = (rgb.g - rgb.b) / 255;
      const costs = {} as Record<CubeColor, number>;
      const sorted: number[] = [];

      for (const c of COLOR_ORDER) {
        const p = protos[c];
        const anchored = Boolean(hasAnchor[c]);
        let cost = labDistance(lab, p.lab) * (anchored ? 0.9 : 0.68);
        if (c === 'W') {
          cost += Math.max(0, hsv.s - Math.max(0.26, p.hsv.s + 0.12)) * 160;
        } else {
          cost += hueDiffDeg(hsv.h, p.hsv.h) * (anchored ? 0.7 : c === 'R' || c === 'O' ? 1.0 : c === 'Y' ? 1.2 : 0.85);
          if (c === 'R' || c === 'O') {
            cost += Math.abs(gMinusB - p.gMinusB) * 105 + Math.abs(gOverR - p.gOverR) * 85;
          }
          if (c === 'G' && !anchored && gOverR > 1.12 && lab.a < -22) cost -= 22;
          if (c === 'Y' && !anchored && (gOverR > 1.14 || lab.a < -24)) cost += 30;
        }
        costs[c] = cost;
        sorted.push(cost);
      }
      sorted.sort((a, b) => a - b);

      const roScore =
        ((lab.L - pR.lab.L) / 20) * roDir.L +
        ((lab.b - pR.lab.b) / 18) * roDir.b +
        ((gOverR - pR.gOverR) / 0.12) * roDir.gr +
        ((gMinusB - pR.gMinusB) / 0.1) * roDir.gb;

      candidates.push({ index: idx, costs, margin: sorted[1] - sorted[0], lab, gMinusB, gOverR, roScore });
    }
  }

  candidates.sort((a, b) => b.margin - a.margin);
  const assigned: Record<number, CubeColor> = {};

  for (const item of candidates) {
    let bestC: CubeColor = 'W';
    let bestD = Infinity;
    for (const c of COLOR_ORDER) {
      if (remaining[c] <= 0) continue;
      if (item.costs[c] < bestD) {
        bestD = item.costs[c];
        bestC = c;
      }
    }
    assigned[item.index] = bestC;
    remaining[bestC]--;
  }

  // Local 2-opt swap refinement enforcing strict relative ordering on R vs O and G vs Y
  for (let pass = 0; pass < 12; pass++) {
    let improved = false;
    for (let i = 0; i < candidates.length; i++) {
      for (let j = i + 1; j < candidates.length; j++) {
        const a = candidates[i];
        const b = candidates[j];
        const ca = assigned[a.index];
        const cb = assigned[b.index];
        if (ca === cb) continue;

        const before = a.costs[ca] + b.costs[cb];
        const after = a.costs[cb] + b.costs[ca];

        // Exact Fisher-axis ordering: for R vs O, prioritize the measured R->O projection
        // so it cannot oscillate against the generic scalar cost comparison.
        if (ca === 'R' && cb === 'O') {
          if (a.roScore > b.roScore + 0.15) {
            assigned[a.index] = cb;
            assigned[b.index] = ca;
            improved = true;
          } else if (Math.abs(a.roScore - b.roScore) <= 0.15 && after + 0.01 < before) {
            assigned[a.index] = cb;
            assigned[b.index] = ca;
            improved = true;
          }
          continue;
        }
        if (ca === 'O' && cb === 'R') {
          if (b.roScore > a.roScore + 0.15) {
            assigned[a.index] = cb;
            assigned[b.index] = ca;
            improved = true;
          } else if (Math.abs(a.roScore - b.roScore) <= 0.15 && after + 0.01 < before) {
            assigned[a.index] = cb;
            assigned[b.index] = ca;
            improved = true;
          }
          continue;
        }

        if (after + 0.01 < before) {
          assigned[a.index] = cb;
          assigned[b.index] = ca;
          improved = true;
          continue;
        }

        if (
          (ca === 'Y' && cb === 'G' && a.lab.a < b.lab.a - 10 && a.gOverR > b.gOverR + 0.12) ||
          (ca === 'G' && cb === 'Y' && b.lab.a < a.lab.a - 10 && b.gOverR > a.gOverR + 0.12)
        ) {
          assigned[a.index] = cb;
          assigned[b.index] = ca;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }

  for (const item of candidates) {
    result[item.index] = assigned[item.index];
  }

  return result;
}
