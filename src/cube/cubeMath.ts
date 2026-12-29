import { type AppLanguage, TRANSLATIONS } from '../i18n/translations';
import {
  COLOR_ORDER,
  type CubeColor,
  type CubeFacelets,
  FACE_META,
  FACE_OFFSET,
  FACE_ORDER,
  type FaceKey,
  type SolvedCubeFacelets,
  type SolveMoveInfo,
  type ValidationResult,
} from './types';

/** Create a solved 54-sticker cube in standard WCA orientation (U=W, R=R, F=G, D=Y, L=O, B=B). */
export function createSolvedCube(): SolvedCubeFacelets {
  const result: CubeColor[] = new Array(54);
  for (const face of FACE_ORDER) {
    const start = FACE_OFFSET[face];
    const color = FACE_META[face].defaultColor;
    for (let i = 0; i < 9; i++) {
      result[start + i] = color;
    }
  }
  return result;
}

/** Create an empty 54-sticker state where only the 6 center stickers are pre-hinted or all blank. */
export function createBlankCube(prefillCenters = false): CubeFacelets {
  const result: CubeFacelets = new Array(54).fill(null);
  if (prefillCenters) {
    for (const face of FACE_ORDER) {
      result[FACE_OFFSET[face] + 4] = FACE_META[face].defaultColor;
    }
  }
  return result;
}

/** Rotate a single 3x3 face clockwise by 90 degrees (in-place copy). */
function rotateFaceCW(state: CubeFacelets, face: FaceKey): void {
  const o = FACE_OFFSET[face];
  const f = state.slice(o, o + 9);
  state[o + 0] = f[6];
  state[o + 1] = f[3];
  state[o + 2] = f[0];
  state[o + 3] = f[7];
  state[o + 4] = f[4];
  state[o + 5] = f[1];
  state[o + 6] = f[8];
  state[o + 7] = f[5];
  state[o + 8] = f[2];
}

/** Exact 4-cycles of adjacent sticker indices for each clockwise 90° face turn in URFDLB order. */
const ADJACENT_CYCLES: Record<FaceKey, number[][]> = {
  // U (0..8): F top -> L top -> B top -> R top -> F top (verified against +Y right-hand rule!)
  U: [
    [18, 36, 45, 9],
    [19, 37, 46, 10],
    [20, 38, 47, 11],
  ],
  // D (27..35): F bottom -> R bottom -> B bottom -> L bottom -> F bottom
  D: [
    [24, 15, 51, 42],
    [25, 16, 52, 43],
    [26, 17, 53, 44],
  ],
  // R (9..17): F right -> U right -> B left(reversed) -> D right -> F right
  R: [
    [20, 2, 51, 29],
    [23, 5, 48, 32],
    [26, 8, 45, 35],
  ],
  // L (36..44): U left -> F left -> D left -> B right(reversed) -> U left
  L: [
    [0, 18, 27, 53],
    [3, 21, 30, 50],
    [6, 24, 33, 47],
  ],
  // F (18..26): U bottom -> R left -> D top(reversed) -> L right(reversed) -> U bottom
  F: [
    [6, 9, 29, 44],
    [7, 12, 28, 41],
    [8, 15, 27, 38],
  ],
  // B (45..53): U top -> L left(reversed) -> D bottom(reversed) -> R right -> U top
  B: [
    [0, 42, 35, 11],
    [1, 39, 34, 14],
    [2, 36, 33, 17],
  ],
};

function applyQuarterTurnCW(state: CubeFacelets, face: FaceKey): void {
  rotateFaceCW(state, face);
  const cycles = ADJACENT_CYCLES[face];
  for (const [a, b, c, d] of cycles) {
    const tmp = state[d];
    state[d] = state[c];
    state[c] = state[b];
    state[b] = state[a];
    state[a] = tmp;
  }
}

export function parseMove(notation: string): { face: FaceKey; turns: 1 | -1 | 2 } | null {
  const trimmed = notation.trim();
  if (!trimmed) return null;
  const face = trimmed[0].toUpperCase() as FaceKey;
  if (!FACE_ORDER.includes(face)) return null;
  const suffix = trimmed.slice(1);
  if (suffix === '') return { face, turns: 1 };
  if (suffix === "'") return { face, turns: -1 };
  if (suffix === '2') return { face, turns: 2 };
  return null;
}

export function applyMove(state: CubeFacelets, notation: string): CubeFacelets {
  const parsed = parseMove(notation);
  if (!parsed) return state.slice();
  const next = state.slice();
  const cwCount = parsed.turns === 1 ? 1 : parsed.turns === 2 ? 2 : 3;
  for (let i = 0; i < cwCount; i++) {
    applyQuarterTurnCW(next, parsed.face);
  }
  return next;
}

export function applyMoves(state: CubeFacelets, moves: string[]): CubeFacelets {
  let current = state.slice();
  for (const m of moves) {
    current = applyMove(current, m);
  }
  return current;
}

/** Identity permutation [0..53] tracking each sticker's original home position for photo skins. */
export function createSolvedStickerIds(): number[] {
  return Array.from({ length: 54 }, (_, i) => i);
}

/** Generic version of applyMove that permutes any 54-element array (e.g. photo tile home IDs). */
export function applyMoveToArray<T>(arr: T[], notation: string): T[] {
  const parsed = parseMove(notation);
  if (!parsed) return arr.slice();
  const next = arr.slice();
  const cwCount = parsed.turns === 1 ? 1 : parsed.turns === 2 ? 2 : 3;
  const o = FACE_OFFSET[parsed.face];
  const cycles = ADJACENT_CYCLES[parsed.face];
  for (let i = 0; i < cwCount; i++) {
    const f = next.slice(o, o + 9);
    next[o + 0] = f[6];
    next[o + 1] = f[3];
    next[o + 2] = f[0];
    next[o + 3] = f[7];
    next[o + 4] = f[4];
    next[o + 5] = f[1];
    next[o + 6] = f[8];
    next[o + 7] = f[5];
    next[o + 8] = f[2];
    for (const [a, b, c, d] of cycles) {
      const tmp = next[d];
      next[d] = next[c];
      next[c] = next[b];
      next[b] = next[a];
      next[a] = tmp;
    }
  }
  return next;
}

export function applyMovesToArray<T>(arr: T[], moves: string[]): T[] {
  let current = arr.slice();
  for (const m of moves) {
    current = applyMoveToArray(current, m);
  }
  return current;
}

export function splitMoves(alg: string): string[] {
  return alg
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function invertMove(notation: string): string {
  const parsed = parseMove(notation);
  if (!parsed) return notation;
  if (parsed.turns === 2) return `${parsed.face}2`;
  if (parsed.turns === 1) return `${parsed.face}'`;
  return parsed.face;
}

export function invertMoves(moves: string[]): string[] {
  return moves.slice().reverse().map(invertMove);
}

export function generateScrambleMoves(length = 18): string[] {
  const faces: FaceKey[] = ['U', 'R', 'F', 'D', 'L', 'B'];
  const axis: Record<FaceKey, number> = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };
  const suffixes = ['', "'", '2'];
  const result: string[] = [];
  let prevFace: FaceKey | null = null;
  let prevPrevFace: FaceKey | null = null;

  for (let i = 0; i < length; i++) {
    const candidates = faces.filter((f) => {
      if (f === prevFace) return false;
      if (prevFace && prevPrevFace && axis[f] === axis[prevFace] && axis[f] === axis[prevPrevFace]) {
        return false;
      }
      return true;
    });
    const face = candidates[Math.floor(Math.random() * candidates.length)];
    const suffix = suffixes[Math.floor(Math.random() * suffixes.length)];
    result.push(`${face}${suffix}`);
    prevPrevFace = prevFace;
    prevFace = face;
  }
  return result;
}

export function isCubeSolved(state: CubeFacelets): boolean {
  for (const face of FACE_ORDER) {
    const o = FACE_OFFSET[face];
    const center = state[o + 4];
    if (!center) return false;
    for (let i = 0; i < 9; i++) {
      if (state[o + i] !== center) return false;
    }
  }
  return true;
}

/**
 * Convert a color-based 54-sticker array into the canonical Kociemba URFDLB string
 * anchored to the cube's own 6 center stickers (so any cube orientation works!).
 */
export function faceletsToKociembaString(state: CubeFacelets): string | null {
  const colorToFace = new Map<CubeColor, FaceKey>();
  for (const face of FACE_ORDER) {
    const centerColor = state[FACE_OFFSET[face] + 4];
    if (!centerColor || colorToFace.has(centerColor)) return null;
    colorToFace.set(centerColor, face);
  }
  let out = '';
  for (let i = 0; i < 54; i++) {
    const c = state[i];
    if (!c) return null;
    const face = colorToFace.get(c);
    if (!face) return null;
    out += face;
  }
  return out;
}

// Kociemba corner & edge facelet definitions for full mathematical solvability checks
const CORNER_FACELETS: number[][] = [
  [8, 9, 20],   // URF
  [6, 18, 38],  // UFL
  [0, 36, 47],  // ULB
  [2, 45, 11],  // UBR
  [29, 26, 15], // DFR
  [27, 44, 24], // DLF
  [33, 53, 42], // DBL
  [35, 17, 51], // DRB
];

const CORNER_FACES: FaceKey[][] = [
  ['U', 'R', 'F'],
  ['U', 'F', 'L'],
  ['U', 'L', 'B'],
  ['U', 'B', 'R'],
  ['D', 'F', 'R'],
  ['D', 'L', 'F'],
  ['D', 'B', 'L'],
  ['D', 'R', 'B'],
];

const EDGE_FACELETS: number[][] = [
  [5, 10],  // UR
  [7, 19],  // UF
  [3, 37],  // UL
  [1, 46],  // UB
  [32, 16], // DR
  [28, 25], // DF
  [30, 43], // DL
  [34, 52], // DB
  [23, 12], // FR
  [21, 41], // FL
  [50, 39], // BL
  [48, 14], // BR
];

const EDGE_FACES: FaceKey[][] = [
  ['U', 'R'],
  ['U', 'F'],
  ['U', 'L'],
  ['U', 'B'],
  ['D', 'R'],
  ['D', 'F'],
  ['D', 'L'],
  ['D', 'B'],
  ['F', 'R'],
  ['F', 'L'],
  ['B', 'L'],
  ['B', 'R'],
];

function permutationParity(perm: number[]): number {
  let inv = 0;
  for (let i = 0; i < perm.length; i++) {
    for (let j = i + 1; j < perm.length; j++) {
      if (perm[i] > perm[j]) inv++;
    }
  }
  return inv % 2;
}

export function validateCubeState(
  state: CubeFacelets,
  lang: AppLanguage = 'en',
): ValidationResult {
  const tColors = TRANSLATIONS[lang].colors;
  const counts: Record<CubeColor, number> = { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 };
  let filled = 0;
  for (let i = 0; i < 54; i++) {
    const c = state[i];
    if (c) {
      counts[c]++;
      filled++;
    }
  }

  if (filled < 54) {
    const missingCount = 54 - filled;
    return {
      valid: false,
      isSolved: false,
      counts,
      errorCode: 'incomplete',
      message:
        lang === 'vi'
          ? `Còn ${missingCount} ô màu chưa được quét hoặc tô màu.`
          : `${missingCount} sticker${missingCount === 1 ? '' : 's'} still need to be scanned or colored.`,
    };
  }

  const badColors = COLOR_ORDER.filter((c) => counts[c] !== 9);
  if (badColors.length > 0) {
    const summary = badColors
      .map((c) => `${tColors[c]} (${counts[c]}/9)`)
      .join(', ');
    return {
      valid: false,
      isSolved: false,
      counts,
      errorCode: 'counts',
      message:
        lang === 'vi'
          ? `Mỗi màu phải xuất hiện đúng 9 lần. Hãy kiểm tra: ${summary}.`
          : `Each color must appear exactly 9 times. Check: ${summary}.`,
    };
  }

  const kociemba = faceletsToKociembaString(state);
  if (!kociemba) {
    return {
      valid: false,
      isSolved: false,
      counts,
      errorCode: 'duplicate_centers',
      message:
        lang === 'vi'
          ? 'Cả 6 ô tâm phải có màu khác nhau.'
          : 'All 6 center stickers must be different colors.',
    };
  }

  // Validate corners (existence, orientation sum mod 3 === 0)
  const cp: number[] = [];
  const co: number[] = [];
  const seenCorners = new Set<number>();

  for (let i = 0; i < 8; i++) {
    const f = CORNER_FACELETS[i].map((idx) => kociemba[idx] as FaceKey);
    let ori = 0;
    for (let j = 0; j < 3; j++) {
      if (f[j] === 'U' || f[j] === 'D') {
        ori = j;
        break;
      }
    }
    const c1 = f[(ori + 1) % 3];
    const c2 = f[(ori + 2) % 3];
    let found = -1;
    for (let j = 0; j < 8; j++) {
      const target = CORNER_FACES[j];
      if (f[ori] === target[0] && c1 === target[1] && c2 === target[2]) {
        found = j;
        break;
      }
    }
    if (found === -1 || seenCorners.has(found)) {
      return {
        valid: false,
        isSolved: false,
        counts,
        errorCode: 'unsolvable_pieces',
        message:
          lang === 'vi'
            ? 'Một viên góc có vẻ bị tráo hoặc trùng lặp. Hãy kiểm tra kỹ các ô góc gần vùng chói sáng.'
            : 'A corner piece looks swapped or duplicated. Double-check the corner stickers near your lighting glare.',
      };
    }
    seenCorners.add(found);
    cp.push(found);
    co.push(ori);
  }

  const twistSum = co.reduce((a, b) => a + b, 0);
  if (twistSum % 3 !== 0) {
    return {
      valid: false,
      isSolved: false,
      counts,
      errorCode: 'corner_twist',
      message:
        lang === 'vi'
          ? 'Phát hiện lỗi xoắn góc không hợp lệ. Một hoặc nhiều ô góc có thể bị nhận nhầm màu (hoặc bị vặn góc trên khối).'
          : 'Invalid corner twist detected. One or more corner stickers may be misread (or twisted on the cube).',
    };
  }

  // Validate edges (existence, orientation sum mod 2 === 0)
  const ep: number[] = [];
  const eo: number[] = [];
  const seenEdges = new Set<number>();

  for (let i = 0; i < 12; i++) {
    const [a, b] = EDGE_FACELETS[i].map((idx) => kociemba[idx] as FaceKey);
    let found = -1;
    let ori = 0;
    for (let j = 0; j < 12; j++) {
      const [ta, tb] = EDGE_FACES[j];
      if (a === ta && b === tb) {
        found = j;
        ori = 0;
        break;
      }
      if (a === tb && b === ta) {
        found = j;
        ori = 1;
        break;
      }
    }
    if (found === -1 || seenEdges.has(found)) {
      return {
        valid: false,
        isSolved: false,
        counts,
        errorCode: 'unsolvable_pieces',
        message:
          lang === 'vi'
            ? 'Một viên cạnh có vẻ bị tráo hoặc trùng lặp. Hãy đối chiếu các ô cạnh với bảng màu 2D.'
            : 'An edge piece looks swapped or duplicated. Compare the side stickers against the 2D net.',
      };
    }
    seenEdges.add(found);
    ep.push(found);
    eo.push(ori);
  }

  const flipSum = eo.reduce((a, b) => a + b, 0);
  if (flipSum % 2 !== 0) {
    return {
      valid: false,
      isSolved: false,
      counts,
      errorCode: 'edge_flip',
      message:
        lang === 'vi'
          ? 'Phát hiện lỗi lật cạnh không hợp lệ. Có một viên cạnh bị ngược — hãy kiểm tra các ô kề bên.'
          : 'Invalid edge flip detected. One edge piece appears flipped — check adjacent side stickers.',
    };
  }

  if (permutationParity(cp) !== permutationParity(ep)) {
    return {
      valid: false,
      isSolved: false,
      counts,
      errorCode: 'parity',
      message:
        lang === 'vi'
          ? 'Phát hiện lỗi hoán vị chẵn lẻ không thể giải. Hai ô màu có thể đang bị đổi chỗ cho nhau.'
          : 'Unsolvable swap parity detected. Two stickers may be swapped between faces.',
    };
  }

  return {
    valid: true,
    isSolved: isCubeSolved(state),
    counts,
  };
}

const DIRECTION_BY_FACE_I18N: Record<AppLanguage, Record<FaceKey, { cw: string; ccw: string }>> = {
  en: {
    R: { cw: 'up / away from you', ccw: 'down / toward you' },
    L: { cw: 'down / toward you', ccw: 'up / away from you' },
    U: { cw: 'left (across the front)', ccw: 'right (across the front)' },
    D: { cw: 'right (across the front)', ccw: 'left (across the front)' },
    F: { cw: 'clockwise (to the right)', ccw: 'counter-clockwise (to the left)' },
    B: { cw: 'counter-clockwise from front', ccw: 'clockwise from front' },
  },
  vi: {
    R: { cw: 'đẩy lên / ra xa bạn', ccw: 'kéo xuống / về phía bạn' },
    L: { cw: 'kéo xuống / về phía bạn', ccw: 'đẩy lên / ra xa bạn' },
    U: { cw: 'sang trái (ngang mặt trước)', ccw: 'sang phải (ngang mặt trước)' },
    D: { cw: 'sang phải (ngang mặt trước)', ccw: 'sang trái (ngang mặt trước)' },
    F: { cw: 'cùng chiều kim đồng hồ (sang phải)', ccw: 'ngược chiều kim đồng hồ (sang trái)' },
    B: { cw: 'ngược chiều kim đồng hồ từ mặt trước', ccw: 'cùng chiều kim đồng hồ từ mặt trước' },
  },
};

export function describeMove(
  notation: string,
  state?: CubeFacelets,
  lang: AppLanguage = 'en',
): SolveMoveInfo {
  const parsed = parseMove(notation) ?? { face: 'R' as FaceKey, turns: 1 as const };
  const meta = FACE_META[parsed.face];
  const t = TRANSLATIONS[lang];
  const faceName = t.faces[parsed.face].shortName;
  const centerColor = state ? state[FACE_OFFSET[parsed.face] + 4] : null;
  const colorName = centerColor ? t.colors[centerColor] : t.colors[meta.defaultColor];

  if (parsed.turns === 2) {
    return {
      notation: `${parsed.face}2`,
      face: parsed.face,
      turns: 2,
      faceName,
      colorName,
      directionLabel: lang === 'vi' ? 'Xoay 180° (nửa vòng)' : '180° half turn',
      instruction:
        lang === 'vi'
          ? `Xoay mặt ${faceName} (${colorName}) 180° (hai lần 90°).`
          : `Turn the ${faceName} (${colorName}) face 180° (two quarter turns).`,
    };
  }
  const dir = DIRECTION_BY_FACE_I18N[lang][parsed.face];
  if (parsed.turns === -1) {
    return {
      notation: `${parsed.face}'`,
      face: parsed.face,
      turns: -1,
      faceName,
      colorName,
      directionLabel: lang === 'vi' ? '90° ngược chiều kim đồng hồ' : '90° counter-clockwise',
      instruction:
        lang === 'vi'
          ? `Xoay mặt ${faceName} (${colorName}) 90° ngược chiều kim đồng hồ — ${dir.ccw}.`
          : `Turn the ${faceName} (${colorName}) face 90° counter-clockwise — ${dir.ccw}.`,
    };
  }
  return {
    notation: parsed.face,
    face: parsed.face,
    turns: 1,
    faceName,
    colorName,
    directionLabel: lang === 'vi' ? '90° theo chiều kim đồng hồ' : '90° clockwise',
    instruction:
      lang === 'vi'
        ? `Xoay mặt ${faceName} (${colorName}) 90° theo chiều kim đồng hồ — ${dir.cw}.`
        : `Turn the ${faceName} (${colorName}) face 90° clockwise — ${dir.cw}.`,
  };
}

/**
 * Maps a 3D cubie coordinate (x, y, z in {-1,0,1}) and world normal direction
 * to its canonical facelet index in 0..53. Used by Three.js to bind stickers accurately.
 */
export function cubieNormalToFaceletIndex(
  x: number,
  y: number,
  z: number,
  nx: number,
  ny: number,
  nz: number,
): number | null {
  if (ny === 1) return FACE_OFFSET.U + (z + 1) * 3 + (x + 1);
  if (ny === -1) return FACE_OFFSET.D + (1 - z) * 3 + (x + 1);
  if (nx === 1) return FACE_OFFSET.R + (1 - y) * 3 + (1 - z);
  if (nx === -1) return FACE_OFFSET.L + (1 - y) * 3 + (z + 1);
  if (nz === 1) return FACE_OFFSET.F + (1 - y) * 3 + (x + 1);
  if (nz === -1) return FACE_OFFSET.B + (1 - y) * 3 + (1 - x);
  return null;
}
