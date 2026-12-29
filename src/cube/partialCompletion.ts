import { type AppLanguage, TRANSLATIONS } from '../i18n/translations';
import { validateCubeState } from './cubeMath';
import {
  COLOR_ORDER,
  type CubeColor,
  type CubeFacelets,
  FACE_META,
  FACE_OFFSET,
  FACE_ORDER,
  type FaceKey,
  type SolvedCubeFacelets,
} from './types';

const OPPOSITE_COLOR: Record<CubeColor, CubeColor> = {
  W: 'Y',
  Y: 'W',
  G: 'B',
  B: 'G',
  R: 'O',
  O: 'R',
};

const OPPOSITE_FACE: Record<FaceKey, FaceKey> = {
  U: 'D',
  D: 'U',
  R: 'L',
  L: 'R',
  F: 'B',
  B: 'F',
};

// Must match Kociemba corner & edge facelet definitions in cubeMath.ts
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

export function countFilledStickers(facelets: CubeFacelets): number {
  let count = 0;
  for (let i = 0; i < 54; i++) {
    if (facelets[i] !== null) count++;
  }
  return count;
}

export function countCompleteFaces(facelets: CubeFacelets): number {
  let total = 0;
  for (const face of FACE_ORDER) {
    const o = FACE_OFFSET[face];
    let full = true;
    for (let i = 0; i < 9; i++) {
      if (!facelets[o + i]) {
        full = false;
        break;
      }
    }
    if (full) total++;
  }
  return total;
}

export function getScannedFaceProgress(
  facelets: CubeFacelets,
  face: FaceKey,
): { filled: number; matching: number; center: CubeColor | null } {
  const o = FACE_OFFSET[face];
  const center = facelets[o + 4];
  let filled = 0;
  let matching = 0;
  for (let i = 0; i < 9; i++) {
    const c = facelets[o + i];
    if (c) {
      filled++;
      if (center && c === center) matching++;
    }
  }
  return { filled, matching, center };
}

export function isPartialReadyToSolve(facelets: CubeFacelets): boolean {
  const filled = countFilledStickers(facelets);
  if (filled === 54) return validateCubeState(facelets).valid;
  // Ready as soon as at least 1 complete face (or 9+ stickers) is present with valid <=9 counts
  const counts: Record<CubeColor, number> = { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 };
  for (let i = 0; i < 54; i++) {
    const c = facelets[i];
    if (c) {
      counts[c]++;
      if (counts[c] > 9) return false;
    }
  }
  const seenCenters = new Set<CubeColor>();
  for (const f of FACE_ORDER) {
    const c = facelets[FACE_OFFSET[f] + 4];
    if (c) {
      if (seenCenters.has(c)) return false;
      seenCenters.add(c);
    }
  }
  return countCompleteFaces(facelets) >= 1 || filled >= 9;
}

export interface PartialCompletionResult {
  ok: boolean;
  completed?: SolvedCubeFacelets;
  estimatedIndices: number[];
  scannedFacesCount: number;
  usedEstimation: boolean;
  error?: string;
}

function assignCenters(facelets: CubeFacelets): Record<FaceKey, CubeColor> | null {
  const centers = {} as Partial<Record<FaceKey, CubeColor>>;
  const used = new Set<CubeColor>();

  // 1. Respect all already-filled centers
  for (const face of FACE_ORDER) {
    const c = facelets[FACE_OFFSET[face] + 4];
    if (!c) continue;
    if (used.has(c)) return null;
    centers[face] = c;
    used.add(c);
  }

  // 2. Infer opposite centers using standard Rubik's color scheme
  for (const face of FACE_ORDER) {
    if (centers[face]) continue;
    const oppColor = centers[OPPOSITE_FACE[face]];
    if (oppColor) {
      const target = OPPOSITE_COLOR[oppColor];
      if (!used.has(target)) {
        centers[face] = target;
        used.add(target);
      }
    }
  }

  // 3. Fill any remaining blanks with standard defaults
  for (const face of FACE_ORDER) {
    if (centers[face]) continue;
    const def = FACE_META[face].defaultColor;
    if (!used.has(def)) {
      centers[face] = def;
      used.add(def);
    }
  }

  // 4. Fallback to any remaining unused color
  for (const face of FACE_ORDER) {
    if (centers[face]) continue;
    const avail = COLOR_ORDER.find((c) => !used.has(c));
    if (!avail) return null;
    centers[face] = avail;
    used.add(avail);
  }

  return centers as Record<FaceKey, CubeColor>;
}

interface PieceAssignment {
  perm: number[];
  ori: number[];
}

function solveEdgesCSP(
  known: (FaceKey | null)[],
  targetParity: 0 | 1 | null,
): PieceAssignment | null {
  // Order slots by most known stickers first for near-instant backtracking
  const slotMeta = EDGE_FACELETS.map((indices, slot) => {
    const req: (FaceKey | null)[] = indices.map((i) => known[i]);
    const knownCount = req.filter(Boolean).length;
    return { slot, req, knownCount };
  });
  slotMeta.sort((a, b) => b.knownCount - a.knownCount || a.slot - b.slot);

  const used = new Array<boolean>(12).fill(false);
  const perm = new Array<number>(12).fill(-1);
  const ori = new Array<number>(12).fill(0);
  let nodes = 0;

  const dfs = (depth: number, flipSum: number): boolean => {
    if (depth === 12) {
      if (flipSum % 2 !== 0) return false;
      if (targetParity !== null && permutationParity(perm) !== targetParity) return false;
      return true;
    }
    if (++nodes > 120000) return false;

    const { slot, req } = slotMeta[depth];

    // Prefer keeping identity piece at its home slot when unconstrained so hidden faces stay tidy
    const candidates: number[] = [];
    if (!used[slot]) candidates.push(slot);
    for (let p = 0; p < 12; p++) {
      if (p !== slot && !used[p]) candidates.push(p);
    }

    for (const p of candidates) {
      const piece = EDGE_FACES[p];
      for (const o of [0, 1]) {
        const f0 = o === 0 ? piece[0] : piece[1];
        const f1 = o === 0 ? piece[1] : piece[0];
        if (req[0] && req[0] !== f0) continue;
        if (req[1] && req[1] !== f1) continue;
        used[p] = true;
        perm[slot] = p;
        ori[slot] = o;
        if (dfs(depth + 1, flipSum + o)) return true;
        used[p] = false;
      }
    }
    return false;
  };

  return dfs(0, 0) ? { perm, ori } : null;
}

function solveCornersCSP(
  known: (FaceKey | null)[],
  targetParity: 0 | 1 | null,
): PieceAssignment | null {
  const slotMeta = CORNER_FACELETS.map((indices, slot) => {
    const req: (FaceKey | null)[] = indices.map((i) => known[i]);
    const knownCount = req.filter(Boolean).length;
    return { slot, req, knownCount };
  });
  slotMeta.sort((a, b) => b.knownCount - a.knownCount || a.slot - b.slot);

  const used = new Array<boolean>(8).fill(false);
  const perm = new Array<number>(8).fill(-1);
  const ori = new Array<number>(8).fill(0);
  let nodes = 0;

  const dfs = (depth: number, twistSum: number): boolean => {
    if (depth === 8) {
      if (twistSum % 3 !== 0) return false;
      if (targetParity !== null && permutationParity(perm) !== targetParity) return false;
      return true;
    }
    if (++nodes > 120000) return false;

    const { slot, req } = slotMeta[depth];
    const candidates: number[] = [];
    if (!used[slot]) candidates.push(slot);
    for (let p = 0; p < 8; p++) {
      if (p !== slot && !used[p]) candidates.push(p);
    }

    for (const p of candidates) {
      const piece = CORNER_FACES[p];
      for (let o = 0; o < 3; o++) {
        const f = [null, null, null] as unknown as FaceKey[];
        f[o] = piece[0];
        f[(o + 1) % 3] = piece[1];
        f[(o + 2) % 3] = piece[2];
        if (req[0] && req[0] !== f[0]) continue;
        if (req[1] && req[1] !== f[1]) continue;
        if (req[2] && req[2] !== f[2]) continue;
        used[p] = true;
        perm[slot] = p;
        ori[slot] = o;
        if (dfs(depth + 1, twistSum + o)) return true;
        used[p] = false;
      }
    }
    return false;
  };

  return dfs(0, 0) ? { perm, ori } : null;
}

/**
 * Complete any partial cube (including just 1 scanned face = 9 stickers!) into a
 * mathematically valid, 100% solvable 54-sticker cube while preserving every scanned
 * sticker untouched. Always returns honest metadata indicating which indices were estimated.
 */
export function completePartialCube(
  facelets: CubeFacelets,
  lang: AppLanguage = 'en',
): PartialCompletionResult {
  const tColors = TRANSLATIONS[lang].colors;
  const scannedFacesCount = countCompleteFaces(facelets);
  const estimatedIndices: number[] = [];
  for (let i = 0; i < 54; i++) {
    if (!facelets[i]) estimatedIndices.push(i);
  }

  // Already full cube: just validate normally
  if (estimatedIndices.length === 0) {
    const check = validateCubeState(facelets, lang);
    if (!check.valid) {
      return {
        ok: false,
        estimatedIndices: [],
        scannedFacesCount,
        usedEstimation: false,
        error: check.message,
      };
    }
    return {
      ok: true,
      completed: facelets as SolvedCubeFacelets,
      estimatedIndices: [],
      scannedFacesCount,
      usedEstimation: false,
    };
  }

  if (estimatedIndices.length === 54) {
    return {
      ok: false,
      estimatedIndices,
      scannedFacesCount: 0,
      usedEstimation: false,
      error:
        lang === 'vi'
          ? 'Hãy quét hoặc tô ít nhất một mặt trước khi giải.'
          : 'Scan or paint at least one face before solving.',
    };
  }

  // Validate per-color upper bound (<= 9) before attempting completion
  const counts: Record<CubeColor, number> = { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 };
  for (let i = 0; i < 54; i++) {
    const c = facelets[i];
    if (c) counts[c]++;
  }
  const over = COLOR_ORDER.filter((c) => counts[c] > 9);
  if (over.length > 0) {
    const summary = over.map((c) => `${tColors[c]} (${counts[c]}/9)`).join(', ');
    return {
      ok: false,
      estimatedIndices,
      scannedFacesCount,
      usedEstimation: false,
      error:
        lang === 'vi'
          ? `Quá nhiều ô của một màu: ${summary}.`
          : `Too many stickers of one color: ${summary}.`,
    };
  }

  // 1. Assign unique centers respecting user's scanned centers
  const centers = assignCenters(facelets);
  if (!centers) {
    return {
      ok: false,
      estimatedIndices,
      scannedFacesCount,
      usedEstimation: false,
      error:
        lang === 'vi'
          ? 'Phát hiện màu tâm bị trùng — mỗi mặt đã quét phải có màu tâm khác nhau.'
          : 'Duplicate center colors detected — each scanned face must have a unique center.',
    };
  }

  const colorToFace = new Map<CubeColor, FaceKey>();
  for (const face of FACE_ORDER) {
    colorToFace.set(centers[face], face);
  }

  const known: (FaceKey | null)[] = new Array(54).fill(null);
  for (const face of FACE_ORDER) {
    known[FACE_OFFSET[face] + 4] = face;
  }
  for (let i = 0; i < 54; i++) {
    const c = facelets[i];
    if (c) {
      known[i] = colorToFace.get(c) ?? null;
    }
  }

  // 2. Solve edges & corners with exact twist, flip, and matching permutation parity!
  let edges: PieceAssignment | null = null;
  let corners: PieceAssignment | null = null;

  for (const parity of [0, 1] as const) {
    const eTry = solveEdgesCSP(known, parity);
    if (!eTry) continue;
    const cTry = solveCornersCSP(known, parity);
    if (cTry) {
      edges = eTry;
      corners = cTry;
      break;
    }
  }

  if (!edges || !corners) {
    return {
      ok: false,
      estimatedIndices,
      scannedFacesCount,
      usedEstimation: false,
      error:
        lang === 'vi'
          ? 'Các ô vừa quét không thể ghép thành một khối Rubik vật lý hợp lệ. Hãy kiểm tra lại màu cạnh và góc kề bên.'
          : 'The scanned stickers cannot form a valid physical cube. Double-check adjacent edge or corner colors.',
    };
  }

  // 4. Materialize completed 54-sticker cube state
  const completed = new Array<CubeColor>(54);
  for (const face of FACE_ORDER) {
    completed[FACE_OFFSET[face] + 4] = centers[face];
  }

  for (let slot = 0; slot < 8; slot++) {
    const piece = CORNER_FACES[corners.perm[slot]];
    const o = corners.ori[slot];
    const indices = CORNER_FACELETS[slot];
    completed[indices[o]] = centers[piece[0]];
    completed[indices[(o + 1) % 3]] = centers[piece[1]];
    completed[indices[(o + 2) % 3]] = centers[piece[2]];
  }

  for (let slot = 0; slot < 12; slot++) {
    const piece = EDGE_FACES[edges.perm[slot]];
    const o = edges.ori[slot];
    const indices = EDGE_FACELETS[slot];
    completed[indices[o]] = centers[piece[0]];
    completed[indices[1 - o]] = centers[piece[1]];
  }

  // Final sanity check: every original sticker preserved AND valid cube
  const check = validateCubeState(completed, lang);
  if (!check.valid) {
    return {
      ok: false,
      estimatedIndices,
      scannedFacesCount,
      usedEstimation: false,
      error:
        check.message ??
        (lang === 'vi'
          ? 'Không thể dựng khối hợp lệ từ các ô đã quét.'
          : 'Could not build a valid cube from the scanned stickers.'),
    };
  }

  return {
    ok: true,
    completed,
    estimatedIndices,
    scannedFacesCount,
    usedEstimation: true,
  };
}
