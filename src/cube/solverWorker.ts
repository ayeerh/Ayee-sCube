/// <reference lib="webworker" />
import Cube from 'cubejs';

let initialized = false;

function ensureInit() {
  if (!initialized) {
    Cube.initSolver();
    initialized = true;
  }
}

self.onmessage = (event: MessageEvent<{ id: number; type: 'init' | 'solve'; kociemba?: string }>) => {
  const { id, type, kociemba } = event.data;
  try {
    if (type === 'init') {
      ensureInit();
      self.postMessage({ id, ok: true, ready: true });
      return;
    }

    if (type === 'solve') {
      if (!kociemba || kociemba.length !== 54) {
        self.postMessage({ id, ok: false, error: 'Invalid cube state string.' });
        return;
      }
      ensureInit();
      const cube = Cube.fromString(kociemba);
      if (cube.isSolved()) {
        self.postMessage({ id, ok: true, moves: [] });
        return;
      }
      const solution = cube.solve();
      const moves = solution ? solution.trim().split(/\s+/).filter(Boolean) : [];
      self.postMessage({ id, ok: true, moves });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to compute solution.';
    self.postMessage({ id, ok: false, error: message });
  }
};
