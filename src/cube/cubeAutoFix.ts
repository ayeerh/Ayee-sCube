import { type AppLanguage, TRANSLATIONS } from '../i18n/translations';
import { validateCubeState } from './cubeMath';
import {
  COLOR_ORDER,
  type CubeColor,
  type CubeFacelets,
  FACE_OFFSET,
  FACE_ORDER,
  type FaceKey,
  type SolvedCubeFacelets,
} from './types';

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

const POSITION_LABELS_I18N: Record<AppLanguage, string[]> = {
  en: [
    'top-left',
    'top-edge',
    'top-right',
    'left-edge',
    'center',
    'right-edge',
    'bottom-left',
    'bottom-edge',
    'bottom-right',
  ],
  vi: [
    'góc trên-trái',
    'cạnh trên',
    'góc trên-phải',
    'cạnh trái',
    'tâm',
    'cạnh phải',
    'góc dưới-trái',
    'cạnh dưới',
    'góc dưới-phải',
  ],
};

const OPPOSITE: Record<CubeColor, CubeColor> = {
  W: 'Y',
  Y: 'W',
  R: 'O',
  O: 'R',
  G: 'B',
  B: 'G',
};

function rot90CW(face: CubeColor[]): CubeColor[] {
  return [face[6], face[3], face[0], face[7], face[4], face[1], face[8], face[5], face[2]];
}

function rotateFaceArray(face: CubeColor[], turnsCW: number): CubeColor[] {
  let out = face.slice();
  const n = ((turnsCW % 4) + 4) % 4;
  for (let i = 0; i < n; i++) out = rot90CW(out);
  return out;
}

/** Return a copy of `facelets` with a single face rotated clockwise by `turnsCW` quarter turns. */
export function rotateFaceInCube(
  facelets: CubeFacelets,
  face: FaceKey,
  turnsCW = 1,
): CubeFacelets {
  const next = facelets.slice();
  const o = FACE_OFFSET[face];
  const f = next.slice(o, o + 9);
  const n = ((turnsCW % 4) + 4) % 4;
  for (let step = 0; step < n; step++) {
    const tmp = f.slice();
    f[0] = tmp[6];
    f[1] = tmp[3];
    f[2] = tmp[0];
    f[3] = tmp[7];
    f[4] = tmp[4];
    f[5] = tmp[1];
    f[6] = tmp[8];
    f[7] = tmp[5];
    f[8] = tmp[2];
  }
  for (let i = 0; i < 9; i++) next[o + i] = f[i];
  return next;
}

function conflictScore(state: CubeColor[]): number {
  let bad = 0;
  for (const idxs of CORNER_FACELETS) {
    const a = state[idxs[0]];
    const b = state[idxs[1]];
    const c = state[idxs[2]];
    if (a === b || b === c || a === c) bad += 2;
    if (OPPOSITE[a] === b || OPPOSITE[b] === c || OPPOSITE[a] === c) bad += 3;
  }
  for (const idxs of EDGE_FACELETS) {
    const a = state[idxs[0]];
    const b = state[idxs[1]];
    if (a === b) bad += 2;
    if (OPPOSITE[a] === b) bad += 3;
  }
  return bad;
}

function rotationLabel(turnsCW: number, lang: AppLanguage): string {
  if (lang === 'vi') {
    if (turnsCW === 1) return '90° cùng chiều kim đồng hồ';
    if (turnsCW === 2) return '180°';
    return '90° ngược chiều kim đồng hồ';
  }
  if (turnsCW === 1) return '90° CW';
  if (turnsCW === 2) return '180°';
  return '90° CCW';
}

export interface StickerFixChange {
  index: number;
  face: FaceKey;
  localIndex: number;
  from: CubeColor;
  to: CubeColor;
  label: string;
}

export interface SmartCubeFix {
  fixedState: SolvedCubeFacelets;
  faceRotations: Partial<Record<FaceKey, 1 | 2 | 3>>;
  stickerChanges: StickerFixChange[];
  /** Indices on the *current* unrotated net to highlight for the user. */
  highlightIndices: number[];
  summary: string;
  /** True when the fix produces a 100% mathematically valid, solvable cube. */
  exact: boolean;
}

/** Map a local index on a rotated face back to its index in the unrotated face. */
function unrotateLocalIndex(localIdx: number, turnsCW: number): number {
  // Forward rot90CW maps old[6]->new[0], old[3]->new[1], old[0]->new[2], ...
  const fwd = [6, 3, 0, 7, 4, 1, 8, 5, 2];
  let idx = localIdx;
  const n = ((turnsCW % 4) + 4) % 4;
  for (let i = 0; i < n; i++) idx = fwd[idx];
  return idx;
}

/**
 * Diagnoses two of the most common real-world scanning failures in <15ms:
 *  1. Sideways / 90°-rotated faces (e.g. tilting Top/Bottom straight from Left instead of Front).
 *  2. 1-sticker (or 2-sticker swap) color misreads (e.g. Red 10/9 vs Orange 8/9).
 *
 * Returns a transparent, human-readable 1-click fix suggestion without ever mutating state silently.
 */
export function findSmartCubeFix(
  facelets: CubeFacelets,
  lockedIndices?: Set<number>,
  lang: AppLanguage = 'en',
): SmartCubeFix | null {
  if (facelets.some((c) => c === null)) return null;
  const base = facelets as SolvedCubeFacelets;
  if (validateCubeState(base, lang).valid) return null;

  // Check color counts
  const counts: Record<CubeColor, number> = { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 };
  for (const c of base) counts[c]++;
  const excess = COLOR_ORDER.filter((c) => counts[c] > 9);
  const missing = COLOR_ORDER.filter((c) => counts[c] < 9);
  const totalOver = excess.reduce((s, c) => s + (counts[c] - 9), 0);

  // Precompute all 4 rotations of each face
  const rawFaces = FACE_ORDER.map((f) => base.slice(FACE_OFFSET[f], FACE_OFFSET[f] + 9));
  const rotCache: CubeColor[][][] = rawFaces.map((f) => [
    rotateFaceArray(f, 0),
    rotateFaceArray(f, 1),
    rotateFaceArray(f, 2),
    rotateFaceArray(f, 3),
  ]);

  // Search all 4^6 = 4096 face rotation combinations and rank lowest conflict score first.
  // Keep `rotCount` (fewest rotated faces) as a tiebreaker so e.g. U/D rotate instead of F/R/B/L!
  interface OrientationCandidate {
    rots: number[];
    bad: number;
    rotCount: number;
    state: SolvedCubeFacelets;
  }

  const candidates: OrientationCandidate[] = [];
  for (let rU = 0; rU < 4; rU++) {
    for (let rR = 0; rR < 4; rR++) {
      for (let rF = 0; rF < 4; rF++) {
        for (let rD = 0; rD < 4; rD++) {
          for (let rL = 0; rL < 4; rL++) {
            for (let rB = 0; rB < 4; rB++) {
              const rots = [rU, rR, rF, rD, rL, rB];
              const rotCount = rots.reduce((acc, r) => acc + (r === 0 ? 0 : 1), 0);
              const state: SolvedCubeFacelets = [
                ...rotCache[0][rU],
                ...rotCache[1][rR],
                ...rotCache[2][rF],
                ...rotCache[3][rD],
                ...rotCache[4][rL],
                ...rotCache[5][rB],
              ];
              const bad = conflictScore(state);
              if (bad <= 6) {
                candidates.push({ rots, bad, rotCount, state });
              }
            }
          }
        }
      }
    }
  }

  candidates.sort((a, b) => a.bad - b.bad || a.rotCount - b.rotCount);

  const t = TRANSLATIONS[lang];
  const posLabels = POSITION_LABELS_I18N[lang];

  const buildSummary = (
    faceRotations: Partial<Record<FaceKey, 1 | 2 | 3>>,
    stickerChanges: StickerFixChange[],
  ): string => {
    const parts: string[] = [];
    for (const f of FACE_ORDER) {
      const r = faceRotations[f];
      if (r) {
        parts.push(
          lang === 'vi'
            ? `xoay mặt ${t.faces[f].shortName} ${rotationLabel(r, lang)}`
            : `rotate ${t.faces[f].shortName} ${rotationLabel(r, lang)}`,
        );
      }
    }
    for (const ch of stickerChanges) {
      parts.push(
        lang === 'vi'
          ? `đổi ô ${posLabels[ch.localIndex]} mặt ${t.faces[ch.face].shortName} (${ch.face}${ch.localIndex + 1}) từ ${t.colors[ch.from]} sang ${t.colors[ch.to]}`
          : `change ${t.faces[ch.face].shortName} ${posLabels[ch.localIndex]} (${ch.face}${ch.localIndex + 1}) from ${t.colors[ch.from]} to ${t.colors[ch.to]}`,
      );
    }
    if (parts.length === 0) {
      return lang === 'vi' ? 'Đã điều chỉnh trạng thái khối.' : 'Cube state adjusted.';
    }
    const joined = parts.join(', ');
    return `${joined.charAt(0).toUpperCase()}${joined.slice(1)}.`;
  };

  const toRotMap = (rots: number[]): Partial<Record<FaceKey, 1 | 2 | 3>> => {
    const map: Partial<Record<FaceKey, 1 | 2 | 3>> = {};
    FACE_ORDER.forEach((f, idx) => {
      if (rots[idx] !== 0) map[f] = rots[idx] as 1 | 2 | 3;
    });
    return map;
  };

  // Pass 1: Pure face rotation fix (counts already 9/9!)
  if (totalOver === 0) {
    for (const cand of candidates) {
      if (cand.bad !== 0) break;
      if (validateCubeState(cand.state).valid) {
        const faceRotations = toRotMap(cand.rots);
        return {
          fixedState: cand.state,
          faceRotations,
          stickerChanges: [],
          highlightIndices: [],
          summary: buildSummary(faceRotations, []),
          exact: true,
        };
      }
    }
  }

  // Pass 2: Face rotations + EXACT 1-sticker color correction (e.g. 10/9 Red, 8/9 Orange)
  if (totalOver === 1 && excess.length === 1 && missing.length === 1) {
    const fromC = excess[0];
    const toC = missing[0];
    const topCandidates = candidates.slice(0, 24);
    let bestLockedMatch: SmartCubeFix | null = null;

    for (const cand of topCandidates) {
      const faceRotations = toRotMap(cand.rots);
      for (let i = 0; i < 54; i++) {
        if (i % 9 === 4) continue; // never flip center
        if (cand.state[i] !== fromC) continue;
        const copy = cand.state.slice();
        copy[i] = toC;
        if (!validateCubeState(copy).valid) continue;

        const faceIdx = Math.floor(i / 9);
        const face = FACE_ORDER[faceIdx];
        const localIndex = i % 9;
        const origLocal = unrotateLocalIndex(localIndex, cand.rots[faceIdx]);
        const origIndex = FACE_OFFSET[face] + origLocal;
        const change: StickerFixChange = {
          index: i,
          face,
          localIndex,
          from: fromC,
          to: toC,
          label: `${face}${localIndex + 1}`,
        };
        const fix: SmartCubeFix = {
          fixedState: copy,
          faceRotations,
          stickerChanges: [change],
          highlightIndices: [origIndex],
          summary: buildSummary(faceRotations, [change]),
          exact: true,
        };
        if (!lockedIndices?.has(origIndex)) {
          return fix; // Prefer modifying an unlocked sticker first
        }
        if (!bestLockedMatch) bestLockedMatch = fix;
      }
    }

    if (bestLockedMatch) return bestLockedMatch;
  }

  // Pass 3: Orientation-only suggestion when faces are clearly rotated (e.g. bad drops from >=6 to 0)
  // even if more than 1 sticker still needs color checking!
  const originalBad = conflictScore(base);
  if (candidates.length > 0 && candidates[0].rotCount > 0 && candidates[0].bad + 6 <= originalBad) {
    const best = candidates[0];
    const faceRotations = toRotMap(best.rots);
    return {
      fixedState: best.state,
      faceRotations,
      stickerChanges: [],
      highlightIndices: [],
      summary:
        lang === 'vi'
          ? `${buildSummary(faceRotations, [])} (Căn thẳng các mặt — sau đó kiểm tra lại số lượng màu còn lại.)`
          : `${buildSummary(faceRotations, [])} (Aligns faces — then check remaining tile counts.)`,
      exact: false,
    };
  }

  return null;
}
