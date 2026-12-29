import { parseMove } from './cubeMath';
import type { FaceKey } from './types';

export interface SpeedSolveStep {
  notation: string;
  /** Duration of the slice rotation animation (ms). */
  turnDurationMs: number;
  /** Brief ergonomic regrip or lookahead beat before turning (ms). */
  pauseBeforeMs: number;
  /** Subtle audio pitch bias (higher for light fingerflicks, deeper for regrips/double turns). */
  pitchBias: number;
  /** Subtle audio gain scale. */
  volume: number;
}

const BASE_FACE_MS: Record<FaceKey, number> = {
  R: 68,
  U: 66,
  F: 84,
  D: 82,
  L: 92,
  B: 102,
};

const OPPOSITE_FACE: Record<FaceKey, FaceKey> = {
  R: 'L',
  L: 'R',
  U: 'D',
  D: 'U',
  F: 'B',
  B: 'F',
};

function isRuTriggerPair(a: FaceKey, b: FaceKey): boolean {
  return (a === 'R' && b === 'U') || (a === 'U' && b === 'R');
}

function isFlowPair(a: FaceKey, b: FaceKey): boolean {
  if (isRuTriggerPair(a, b)) return true;
  if ((a === 'R' || a === 'U') && (b === 'F' || b === 'D')) return true;
  if ((b === 'R' || b === 'U') && (a === 'F' || a === 'D')) return true;
  return false;
}

/**
 * Computes human speedcuber ergonomic timing for a full solve sequence:
 * - Fast fingertrick bursts on R/U triggers
 * - Slight grip resistance & wrist hesitation on L/B/opposite-face switches
 * - Natural lookahead micro-pauses (~F2L/Last-Layer beats)
 * - Calibrated cleanly around ~2.05s – 2.45s for authentic ~20-move World Record pacing
 */
export function buildSpeedSolvePlan(moves: string[]): SpeedSolveStep[] {
  if (moves.length === 0) return [];

  const n = moves.length;
  const parsed = moves.map((m) => parseMove(m));
  // Pick 1–2 subtle lookahead recognition breaths depending on solve length
  const llPauseIdx = n >= 12 ? Math.round(n * 0.62) : -1;
  const f2lPauseIdx = n >= 18 ? Math.round(n * 0.30) : -1;

  const steps: SpeedSolveStep[] = [];
  let prevFace: FaceKey | null = null;
  let burstRun = 0;

  for (let i = 0; i < n; i++) {
    const notation = moves[i];
    const move = parsed[i];
    const face: FaceKey = move?.face ?? 'R';
    const isDouble = move?.turns === 2;
    const isPrime = move?.turns === -1;

    // 1) Base fingertrick speed by face & turn angle
    let turnDurationMs = BASE_FACE_MS[face];
    if (isDouble) {
      turnDurationMs *= face === 'U' || face === 'R' ? 1.58 : 1.46;
    } else if (isPrime && (face === 'U' || face === 'R' || face === 'D')) {
      // Left-index U' or wrist R' flicks are slightly snappier or smoother
      turnDurationMs *= 0.96;
    }

    // 2) Momentum & phrasing between consecutive moves
    let pauseBeforeMs = 0;
    if (prevFace) {
      if (isRuTriggerPair(prevFace, face)) {
        // Classic R/U trigger momentum — fingertricks chain seamlessly
        burstRun += 1;
        turnDurationMs *= Math.max(0.84, 0.94 - Math.min(burstRun, 4) * 0.02);
      } else if (isFlowPair(prevFace, face)) {
        burstRun += 1;
        turnDurationMs *= 0.94;
      } else if (OPPOSITE_FACE[prevFace] === face) {
        // Opposite faces (e.g. R->L or F->B) require a brief hand shift
        burstRun = 0;
        pauseBeforeMs += face === 'B' || prevFace === 'B' ? 42 : 24;
      } else {
        // Unrelated regrip (e.g. F -> L, D -> B)
        burstRun = 0;
        pauseBeforeMs += face === 'B' || face === 'L' ? 28 : 14;
      }
    }

    // 3) Lookahead micro-pauses & finish acceleration
    if (i === 0) {
      // Quick initial pickup launch
      pauseBeforeMs += 18;
    } else if (i === f2lPauseIdx) {
      pauseBeforeMs += 46;
      burstRun = 0;
    } else if (i === llPauseIdx) {
      // Subtle last-layer recognition pause before the closing burst
      pauseBeforeMs += 68;
      burstRun = 0;
    } else if (i >= n - 4) {
      // High-energy AUF / closing trigger sprint
      pauseBeforeMs = Math.min(pauseBeforeMs, 10);
      turnDurationMs *= 0.88;
    }

    // 4) Organic human variance (±7%) so replays never feel metronomic
    const jitter = 0.93 + Math.random() * 0.14;
    turnDurationMs *= jitter;
    if (pauseBeforeMs > 0) {
      pauseBeforeMs *= 0.85 + Math.random() * 0.3;
    }

    // 5) Audio expression matched to fingertrick weight
    const isLight = (face === 'R' || face === 'U') && !isDouble;
    const pitchBias = isDouble ? 0.93 : isLight ? 1.05 : face === 'L' || face === 'B' ? 0.95 : 1.0;
    const volume = isDouble ? 1.0 : isLight ? 0.84 : 0.94;

    steps.push({
      notation,
      turnDurationMs,
      pauseBeforeMs,
      pitchBias,
      volume,
    });

    prevFace = face;
  }

  // Calibrate total duration to sit authentically in the World Record sweet spot (~1.85s–2.42s)
  // while strictly preserving every move's relative ergonomic timing & lookahead phrasing.
  const rawTotal = steps.reduce((acc, s) => acc + s.turnDurationMs + s.pauseBeforeMs, 0);
  const targetMinMs = Math.min(1850, n * 78);
  const targetMaxMs = Math.min(2420, Math.max(1950, n * 112));
  let scale = 1;
  if (rawTotal > targetMaxMs && rawTotal > 0) {
    scale = targetMaxMs / rawTotal;
  } else if (rawTotal < targetMinMs && rawTotal > 0) {
    scale = targetMinMs / rawTotal;
  }

  return steps.map((s) => ({
    ...s,
    turnDurationMs: Math.max(54, Math.round(s.turnDurationMs * scale)),
    pauseBeforeMs: Math.round(s.pauseBeforeMs * scale),
  }));
}
