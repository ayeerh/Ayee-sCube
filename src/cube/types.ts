export type FaceKey = 'U' | 'R' | 'F' | 'D' | 'L' | 'B';

export type CubeColor = 'W' | 'Y' | 'R' | 'O' | 'G' | 'B';

export type StickerState = CubeColor | null;

/** 54 stickers in Kociemba URFDLB order: U(0..8), R(9..17), F(18..26), D(27..35), L(36..44), B(45..53). */
export type CubeFacelets = StickerState[];

export type SolvedCubeFacelets = CubeColor[];

export type AppView = 'studio' | 'scanner' | 'net' | 'guide' | 'trivia';

export type CubeColorProfile = 'auto' | 'classic' | 'neon';

export type LightingMode = 'auto' | 'dim' | 'bright' | 'warm' | 'cool';

export type LightingCondition =
  | 'balanced'
  | 'dim'
  | 'very_dim'
  | 'bright'
  | 'glare'
  | 'warm'
  | 'cool';

export interface LightingEstimate {
  condition: LightingCondition;
  label: string;
  avgLum: number; // 0..255
  wbGain: RGB; // multiplicative Von Kries channel gains
  gamma: number; // exposure exponent (<1 lifts dark, >1 compresses highlights)
  glareRatio: number; // 0..1 fraction of clipped/specular pixels
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface Lab {
  L: number;
  a: number;
  b: number;
}

export interface ColorMeta {
  id: CubeColor;
  name: string;
  shortLabel: string;
  hex: string;
  /** Distinct border hex for light tiles (e.g. white) so edges stay crisp on light studio surfaces. */
  borderHex: string;
  /** High-contrast foreground text color for labels rendered on top of the tile. */
  textHex: string;
  defaultFace: FaceKey;
  /** Reference CIELAB values tuned for standard speedcube / Rubik's stickers under neutral daylight. */
  refLab: Lab;
}

export const COLOR_ORDER: CubeColor[] = ['W', 'Y', 'G', 'B', 'R', 'O'];

export const COLORS: Record<CubeColor, ColorMeta> = {
  W: {
    id: 'W',
    name: 'White',
    shortLabel: 'W',
    hex: '#F4F6F8',
    borderHex: '#CBD5E1',
    textHex: '#0F172A',
    defaultFace: 'U',
    refLab: { L: 92, a: -1, b: 1 },
  },
  Y: {
    id: 'Y',
    name: 'Yellow',
    shortLabel: 'Y',
    hex: '#FFE600',
    borderHex: '#B8A500',
    textHex: '#3B3000',
    defaultFace: 'D',
    refLab: { L: 91, a: -12, b: 89 },
  },
  G: {
    id: 'G',
    name: 'Green',
    shortLabel: 'G',
    hex: '#009E3C',
    borderHex: '#00722B',
    textHex: '#FFFFFF',
    defaultFace: 'F',
    refLab: { L: 56, a: -54, b: 36 },
  },
  B: {
    id: 'B',
    name: 'Blue',
    shortLabel: 'B',
    hex: '#0051CC',
    borderHex: '#003B96',
    textHex: '#FFFFFF',
    defaultFace: 'B',
    refLab: { L: 40, a: 14, b: -58 },
  },
  R: {
    id: 'R',
    name: 'Red',
    shortLabel: 'R',
    hex: '#C4081D',
    borderHex: '#8E0515',
    textHex: '#FFFFFF',
    defaultFace: 'R',
    refLab: { L: 41, a: 65, b: 36 },
  },
  O: {
    id: 'O',
    name: 'Orange',
    shortLabel: 'O',
    hex: '#FF8A00',
    borderHex: '#C26700',
    textHex: '#FFFFFF',
    defaultFace: 'L',
    refLab: { L: 69, a: 38, b: 74 },
  },
};

export const FACE_ORDER: FaceKey[] = ['U', 'R', 'F', 'D', 'L', 'B'];

export const FACE_OFFSET: Record<FaceKey, number> = {
  U: 0,
  R: 9,
  F: 18,
  D: 27,
  L: 36,
  B: 45,
};

export interface FaceMeta {
  key: FaceKey;
  name: string;
  shortName: string;
  defaultColor: CubeColor;
  offset: number;
  /** Which color should sit on each edge when scanning this face so stickers map without twists. */
  scanGuideTop: string;
  scanGuideBottom: string;
  scanGuideLeft: string;
  scanGuideRight: string;
  /** Short plain-English instruction shown right before scanning this face. */
  scanInstruction: string;
  /** Short label describing how to turn the physical cube from the previous scan step. */
  transitionHint: string;
}

export const FACE_META: Record<FaceKey, FaceMeta> = {
  F: {
    key: 'F',
    name: 'Front Face',
    shortName: 'Front',
    defaultColor: 'G',
    offset: 18,
    scanGuideTop: 'White on top',
    scanGuideBottom: 'Yellow on bottom',
    scanGuideLeft: 'Orange left',
    scanGuideRight: 'Red right',
    scanInstruction: 'Hold the cube with the Green center facing the camera and White on top.',
    transitionHint: 'Starting position',
  },
  R: {
    key: 'R',
    name: 'Right Face',
    shortName: 'Right',
    defaultColor: 'R',
    offset: 9,
    scanGuideTop: 'White on top',
    scanGuideBottom: 'Yellow on bottom',
    scanGuideLeft: 'Green left',
    scanGuideRight: 'Blue right',
    scanInstruction: 'Keep White on top and turn the cube 90° left to show the Red center.',
    transitionHint: 'Turn cube left once',
  },
  B: {
    key: 'B',
    name: 'Back Face',
    shortName: 'Back',
    defaultColor: 'B',
    offset: 45,
    scanGuideTop: 'White on top',
    scanGuideBottom: 'Yellow on bottom',
    scanGuideLeft: 'Red left',
    scanGuideRight: 'Orange right',
    scanInstruction: 'Keep White on top and turn the cube 90° left to show the Blue center.',
    transitionHint: 'Turn cube left once',
  },
  L: {
    key: 'L',
    name: 'Left Face',
    shortName: 'Left',
    defaultColor: 'O',
    offset: 36,
    scanGuideTop: 'White on top',
    scanGuideBottom: 'Yellow on bottom',
    scanGuideLeft: 'Blue left',
    scanGuideRight: 'Green right',
    scanInstruction: 'Keep White on top and turn the cube 90° left to show the Orange center.',
    transitionHint: 'Turn cube left once',
  },
  U: {
    key: 'U',
    name: 'Top Face',
    shortName: 'Top',
    defaultColor: 'W',
    offset: 0,
    scanGuideTop: 'Blue on top',
    scanGuideBottom: 'Green on bottom',
    scanGuideLeft: 'Orange left',
    scanGuideRight: 'Red right',
    scanInstruction: 'Hold Green facing you first (NOT Orange), then tilt Top down so Blue is at the top edge and Green is at the bottom edge.',
    transitionHint: 'From Green, tilt top toward you (Blue top)',
  },
  D: {
    key: 'D',
    name: 'Bottom Face',
    shortName: 'Bottom',
    defaultColor: 'Y',
    offset: 27,
    scanGuideTop: 'Green on top',
    scanGuideBottom: 'Blue on bottom',
    scanGuideLeft: 'Orange left',
    scanGuideRight: 'Red right',
    scanInstruction: 'Roll the top edge away from you twice from White (keep Orange left, Red right) so Green is on top and Yellow faces you.',
    transitionHint: 'Roll top away twice (Green top, Blue bottom)',
  },
};

/** Intuitive physical scan sequence: sweep the 4 side faces with White on top, then tilt to Top and Bottom. */
export const SCAN_SEQUENCE: FaceKey[] = ['F', 'R', 'B', 'L', 'U', 'D'];

export interface ScannedFaceSample {
  face: FaceKey;
  /** 9 raw trimmed-mean RGB values captured inside the 3x3 reticle (row-major). */
  rgbs: RGB[];
  /** 9 Lab values converted from the sampled RGBs. */
  labs: Lab[];
  /** Initial classified colors (rebalanced automatically once multiple/all faces exist). */
  colors: CubeColor[];
  /** 0..1 confidence per sticker. */
  confidences: number[];
  capturedAt: number;
}

export interface ValidationResult {
  valid: boolean;
  isSolved: boolean;
  counts: Record<CubeColor, number>;
  errorCode?:
    | 'incomplete'
    | 'counts'
    | 'duplicate_centers'
    | 'unsolvable_pieces'
    | 'corner_twist'
    | 'edge_flip'
    | 'parity';
  message?: string;
}

export interface SolveMoveInfo {
  notation: string;
  face: FaceKey;
  /** 1 = 90° clockwise looking at face, -1 = 90° counter-clockwise, 2 = 180°. */
  turns: 1 | -1 | 2;
  faceName: string;
  colorName: string;
  directionLabel: string;
  instruction: string;
}
