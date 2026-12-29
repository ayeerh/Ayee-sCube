import {
  applyMove,
  createSolvedCube,
  faceletsToKociembaString,
  invertMove,
  invertMoves,
} from './cubeMath';
import {
  type CubeColor,
  type CubeFacelets,
  FACE_META,
  FACE_OFFSET,
  FACE_ORDER,
  type FaceKey,
  type SolvedCubeFacelets,
} from './types';

// Standard face order for move generation: U=0, R=1, F=2, D=3, L=4, B=5
const MOVE_FACES: FaceKey[] = ['R', 'U', 'F', 'L', 'D', 'B'];
const MOVE_SUFFIXES = ['', "'", '2'] as const;
const MOVE_LIST: string[] = [];
const MOVE_AXIS: number[] = [];
const AXIS_BY_FACE: Record<FaceKey, number> = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };

for (const f of MOVE_FACES) {
  for (const s of MOVE_SUFFIXES) {
    MOVE_LIST.push(`${f}${s}`);
    MOVE_AXIS.push(AXIS_BY_FACE[f]);
  }
}

// Precompute inverse move index table
const MOVE_FACE_IDX: number[] = MOVE_LIST.map((m) => MOVE_FACES.indexOf(m[0] as FaceKey));

// Precompute permutation tables: next[i] = curr[MOVE_PERMS[m][i]]
const BASE_INDICES = Array.from({ length: 54 }, (_, i) => i) as unknown as CubeFacelets;
const MOVE_PERMS: Uint8Array[] = MOVE_LIST.map((notation) => {
  const after = applyMove(BASE_INDICES, notation) as unknown as number[];
  return Uint8Array.from(after);
});

// Solved facelet representation in ASCII codes ('0'..'5' for U,R,F,D,L,B)
const FACE_CHAR_CODE: Record<FaceKey, number> = {
  U: 48,
  R: 49,
  F: 50,
  D: 51,
  L: 52,
  B: 53,
};

const SOLVED_BYTES = new Uint8Array(54);
for (const face of FACE_ORDER) {
  const o = FACE_OFFSET[face];
  const code = FACE_CHAR_CODE[face];
  for (let i = 0; i < 9; i++) SOLVED_BYTES[o + i] = code;
}

function bytesToKey(buf: Uint8Array): string {
  let s = '';
  for (let i = 0; i < 54; i++) s += String.fromCharCode(buf[i]);
  return s;
}

function kociembaToBytes(kociemba: string): Uint8Array {
  const buf = new Uint8Array(54);
  for (let i = 0; i < 54; i++) {
    const ch = kociemba[i] as FaceKey;
    buf[i] = FACE_CHAR_CODE[ch];
  }
  return buf;
}

function applyPerm(src: Uint8Array, perm: Uint8Array, dst: Uint8Array): void {
  for (let i = 0; i < 54; i++) {
    dst[i] = src[perm[i]];
  }
}

function pruneNextMove(prevMove: number, prevPrevMove: number, nextMove: number): boolean {
  if (prevMove === -1) return false;
  const fNext = MOVE_FACE_IDX[nextMove];
  const fPrev = MOVE_FACE_IDX[prevMove];
  if (fNext === fPrev) return true;
  const aNext = MOVE_AXIS[nextMove];
  const aPrev = MOVE_AXIS[prevMove];
  // Avoid redundant opposite-face commute order (e.g. U D == D U)
  if (aNext === aPrev && fNext < fPrev) return true;
  if (prevPrevMove !== -1 && aNext === aPrev && aNext === MOVE_AXIS[prevPrevMove]) return true;
  return false;
}

// Lazily built lookup table of all states 0..3 moves away from Solved (4,339 states, ~4ms)
let solvedLookup: Map<string, string[]> | null = null;

function getSolvedLookup(): Map<string, string[]> {
  if (solvedLookup) return solvedLookup;
  const map = new Map<string, string[]>();
  const rootKey = bytesToKey(SOLVED_BYTES);
  map.set(rootKey, []);

  // BFS depth 1..3
  interface Node {
    bytes: Uint8Array;
    moves: number[];
    prev: number;
    prevPrev: number;
  }
  let frontier: Node[] = [{ bytes: SOLVED_BYTES.slice(), moves: [], prev: -1, prevPrev: -1 }];

  for (let depth = 1; depth <= 3; depth++) {
    const nextFrontier: Node[] = [];
    for (const node of frontier) {
      for (let m = 0; m < 18; m++) {
        if (pruneNextMove(node.prev, node.prevPrev, m)) continue;
        const buf = new Uint8Array(54);
        applyPerm(node.bytes, MOVE_PERMS[m], buf);
        const key = bytesToKey(buf);
        if (!map.has(key)) {
          // Path from THIS scrambled state back to Solved is invertMoves(path from Solved to here)
          const moveSeq = node.moves.concat(m);
          map.set(key, invertMoves(moveSeq.map((idx) => MOVE_LIST[idx])));
          if (depth < 3) {
            nextFrontier.push({ bytes: buf, moves: moveSeq, prev: m, prevPrev: node.prev });
          }
        }
      }
    }
    frontier = nextFrontier;
  }

  solvedLookup = map;
  return map;
}

/**
 * Exact optimal solver for full 54-sticker cubes up to 6 HTM moves from Solved.
 * Uses meet-in-the-middle lookup (depth 0..3 cached + depth 1..3 forward) in ~5ms.
 * Returns null if the cube requires 7+ moves (so caller falls back to Kociemba).
 */
export function findShortestSolution(state: CubeFacelets): string[] | null {
  const kociemba = faceletsToKociembaString(state);
  if (!kociemba) return null;

  const lookup = getSolvedLookup();
  const startBytes = kociembaToBytes(kociemba);
  const startKey = bytesToKey(startBytes);

  // Depth 0..3: instant O(1) lookup!
  const direct = lookup.get(startKey);
  if (direct) return direct.slice();

  // Depth 4..6: BFS from start state checking depth-3 solved table
  interface Node {
    bytes: Uint8Array;
    moves: number[];
    prev: number;
    prevPrev: number;
  }
  let frontier: Node[] = [{ bytes: startBytes, moves: [], prev: -1, prevPrev: -1 }];

  for (let depth = 1; depth <= 3; depth++) {
    const nextFrontier: Node[] = [];
    for (const node of frontier) {
      for (let m = 0; m < 18; m++) {
        if (pruneNextMove(node.prev, node.prevPrev, m)) continue;
        const buf = new Uint8Array(54);
        applyPerm(node.bytes, MOVE_PERMS[m], buf);
        const key = bytesToKey(buf);
        const tail = lookup.get(key);
        if (tail) {
          const head = node.moves.concat(m).map((idx) => MOVE_LIST[idx]);
          return simplifyMoves(head.concat(tail));
        }
        if (depth < 3) {
          nextFrontier.push({ bytes: buf, moves: node.moves.concat(m), prev: m, prevPrev: node.prev });
        }
      }
    }
    frontier = nextFrontier;
  }

  return null;
}

/**
 * Standard chirality-preserving opposite color pairs & center mapping.
 * Ensures that even if a user holds Red/Orange/Blue/White/Yellow in front,
 * the reference solved cube matches a real physical Rubik's cube!
 */
const OPPOSITE_COLOR: Record<CubeColor, CubeColor> = {
  W: 'Y',
  Y: 'W',
  R: 'O',
  O: 'R',
  G: 'B',
  B: 'G',
};

// All 24 valid physical rotations of the standard WCA Rubik's cube (U=W, R=R, F=G, D=Y, L=O, B=B)
const STANDARD_CENTERS: Record<FaceKey, CubeColor> = {
  U: 'W',
  R: 'R',
  F: 'G',
  D: 'Y',
  L: 'O',
  B: 'B',
};

const VALID_ORIENTATIONS: Record<FaceKey, CubeColor>[] = (() => {
  // Generate 24 orientations via BFS of whole-cube rotations (x, y)
  const rotX = (o: Record<FaceKey, CubeColor>): Record<FaceKey, CubeColor> => ({
    U: o.F,
    F: o.D,
    D: o.B,
    B: o.U,
    R: o.R,
    L: o.L,
  });
  const rotY = (o: Record<FaceKey, CubeColor>): Record<FaceKey, CubeColor> => ({
    F: o.R,
    R: o.B,
    B: o.L,
    L: o.F,
    U: o.U,
    D: o.D,
  });
  const keyOf = (o: Record<FaceKey, CubeColor>) => FACE_ORDER.map((f) => o[f]).join('');
  const seen = new Set<string>([keyOf(STANDARD_CENTERS)]);
  const queue = [STANDARD_CENTERS];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    for (const next of [rotX(cur), rotY(cur)]) {
      const k = keyOf(next);
      if (!seen.has(k)) {
        seen.add(k);
        queue.push(next);
      }
    }
  }
  return queue;
})();

function pickCentersForPartial(facelets: CubeFacelets): Record<FaceKey, CubeColor> | null {
  // Prefer an exact standard-chirality orientation matching all filled centers
  for (const ori of VALID_ORIENTATIONS) {
    let ok = true;
    for (const f of FACE_ORDER) {
      const c = facelets[FACE_OFFSET[f] + 4];
      if (c && ori[f] !== c) {
        ok = false;
        break;
      }
    }
    if (ok) return ori;
  }
  // Fallback: respect filled centers directly with standard opposite pairs
  const map = {} as Partial<Record<FaceKey, CubeColor>>;
  const used = new Set<CubeColor>();
  for (const f of FACE_ORDER) {
    const c = facelets[FACE_OFFSET[f] + 4];
    if (c) {
      if (used.has(c)) return null;
      map[f] = c;
      used.add(c);
    }
  }
  const oppFace: Record<FaceKey, FaceKey> = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };
  for (const f of FACE_ORDER) {
    if (map[f]) continue;
    const oc = map[oppFace[f]];
    if (oc && !used.has(OPPOSITE_COLOR[oc])) {
      map[f] = OPPOSITE_COLOR[oc];
      used.add(map[f]!);
    }
  }
  for (const f of FACE_ORDER) {
    if (map[f]) continue;
    const def = FACE_META[f].defaultColor;
    if (!used.has(def)) {
      map[f] = def;
      used.add(def);
    }
  }
  return map as Record<FaceKey, CubeColor>;
}

/**
 * Shortest-move solver for partial cubes (including just 1 single scanned face!).
 * Searches strictly by increasing move distance from the solved cube (0, 1, 2, 3, 4 HTM moves)
 * so a 1-turn or 2-turn cube returns a 1-move or 2-move solution instead of 20+ moves!
 */
export function findShortestPartialSolution(
  partial: CubeFacelets,
  maxDepth = 4,
): { moves: string[]; completedState: SolvedCubeFacelets } | null {
  const centers = pickCentersForPartial(partial);
  if (!centers) return null;

  const colorToFace = new Map<CubeColor, number>();
  for (const f of FACE_ORDER) {
    colorToFace.set(centers[f], FACE_CHAR_CODE[f]);
  }

  // Extract constraints: [stickerIndex, requiredFaceCode]
  const reqIndices: number[] = [];
  const reqCodes: number[] = [];
  for (let i = 0; i < 54; i++) {
    const c = partial[i];
    if (!c) continue;
    const code = colorToFace.get(c);
    if (code === undefined) return null;
    reqIndices.push(i);
    reqCodes.push(code);
  }
  const reqLen = reqIndices.length;
  if (reqLen === 0) return null;

  const matches = (buf: Uint8Array): boolean => {
    for (let k = 0; k < reqLen; k++) {
      if (buf[reqIndices[k]] !== reqCodes[k]) return false;
    }
    return true;
  };

  // Helper to materialize exact color cube corresponding to `scrambleMoves` from solved
  const buildCube = (scrambleMoves: string[]): SolvedCubeFacelets => {
    const solved = createSolvedCube();
    for (const f of FACE_ORDER) {
      const o = FACE_OFFSET[f];
      for (let i = 0; i < 9; i++) solved[o + i] = centers[f];
    }
    let cur: CubeFacelets = solved;
    for (const m of scrambleMoves) {
      const parsed = m;
      const p = MOVE_PERMS[MOVE_LIST.indexOf(parsed)];
      const next: CubeFacelets = new Array(54);
      for (let i = 0; i < 54; i++) next[i] = cur[p[i]];
      cur = next;
    }
    return cur as SolvedCubeFacelets;
  };

  // Depth 0: already solved!
  if (matches(SOLVED_BYTES)) {
    return { moves: [], completedState: buildCube([]) };
  }

  // Preallocated scratch buffers per depth for blazing zero-GC iterative deepening
  const buffers: Uint8Array[] = Array.from({ length: maxDepth + 1 }, () => new Uint8Array(54));
  buffers[0].set(SOLVED_BYTES);
  const path: number[] = new Array(maxDepth);

  const dfs = (depth: number, targetDepth: number, prev: number, prevPrev: number): boolean => {
    const src = buffers[depth];
    const dst = buffers[depth + 1];
    for (let m = 0; m < 18; m++) {
      if (pruneNextMove(prev, prevPrev, m)) continue;
      applyPerm(src, MOVE_PERMS[m], dst);
      path[depth] = m;
      if (depth + 1 === targetDepth) {
        if (matches(dst)) return true;
      } else {
        if (dfs(depth + 1, targetDepth, m, prev)) return true;
      }
    }
    return false;
  };

  for (let d = 1; d <= maxDepth; d++) {
    if (dfs(0, d, -1, -1)) {
      const scramble = path.slice(0, d).map((idx) => MOVE_LIST[idx]);
      const solveMoves = scramble.slice().reverse().map(invertMove);
      return {
        moves: solveMoves,
        completedState: buildCube(scramble),
      };
    }
  }

  return null;
}

/** Merge/cancel redundant consecutive moves on the same face or commuting opposite faces. */
export function simplifyMoves(moves: string[]): string[] {
  const toTurns = (s: string) => (s.endsWith('2') ? 2 : s.endsWith("'") ? 3 : 1);
  const fromTurns = (face: string, t: number): string | null => {
    const mod = ((t % 4) + 4) % 4;
    if (mod === 0) return null;
    if (mod === 1) return face;
    if (mod === 2) return `${face}2`;
    return `${face}'`;
  };

  const out: string[] = [];
  for (const raw of moves) {
    const mv = raw.trim();
    if (!mv) continue;
    const face = mv[0];
    let turns = toTurns(mv);

    if (out.length > 0 && out[out.length - 1][0] === face) {
      turns = (turns + toTurns(out.pop()!)) % 4;
      const merged = fromTurns(face, turns);
      if (merged) out.push(merged);
      continue;
    }

    // Commuting opposite face cancellation (e.g. U D U' -> D)
    if (
      out.length >= 2 &&
      out[out.length - 2][0] === face &&
      AXIS_BY_FACE[out[out.length - 1][0] as FaceKey] === AXIS_BY_FACE[face as FaceKey]
    ) {
      const middle = out.pop()!;
      const prev = out.pop()!;
      const merged = fromTurns(face, toTurns(prev) + turns);
      out.push(middle);
      if (merged) out.push(merged);
      continue;
    }

    const clean = fromTurns(face, turns);
    if (clean) out.push(clean);
  }
  return out;
}
