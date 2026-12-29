import { faceletsToKociembaString, validateCubeState } from './cubeMath';
import { findShortestSolution, simplifyMoves } from './shortSolver';
import type { CubeFacelets } from './types';

interface PendingRequest {
  resolve: (value: string[]) => void;
  reject: (err: Error) => void;
}

class SolverClient {
  private worker: Worker | null = null;
  private reqId = 1;
  private pending = new Map<number, PendingRequest>();
  private readyPromise: Promise<void> | null = null;
  private isReady = false;

  private getWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL('./solverWorker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (event: MessageEvent<{ id: number; ok: boolean; moves?: string[]; error?: string; ready?: boolean }>) => {
        const { id, ok, moves, error } = event.data;
        const entry = this.pending.get(id);
        if (!entry) return;
        this.pending.delete(id);
        if (ok) {
          if (event.data.ready) this.isReady = true;
          entry.resolve(moves ?? []);
        } else {
          entry.reject(new Error(error ?? 'Solver failed.'));
        }
      };
      this.worker.onerror = (err) => {
        for (const [, entry] of this.pending) {
          entry.reject(new Error(err.message || 'Solver worker error.'));
        }
        this.pending.clear();
        this.worker = null;
        this.readyPromise = null;
        this.isReady = false;
      };
    }
    return this.worker;
  }

  warmUp(): Promise<void> {
    if (this.isReady) return Promise.resolve();
    if (this.readyPromise) return this.readyPromise;
    this.readyPromise = new Promise<void>((resolve, reject) => {
      try {
        const worker = this.getWorker();
        const id = this.reqId++;
        this.pending.set(id, {
          resolve: () => {
            this.isReady = true;
            resolve();
          },
          reject: (err) => {
            this.readyPromise = null;
            reject(err);
          },
        });
        worker.postMessage({ id, type: 'init' });
      } catch (err) {
        this.readyPromise = null;
        reject(err instanceof Error ? err : new Error('Failed to start solver worker.'));
      }
    });
    return this.readyPromise;
  }

  async solve(state: CubeFacelets): Promise<string[]> {
    const validation = validateCubeState(state);
    if (!validation.valid) {
      throw new Error(validation.message ?? 'Cube state is not valid.');
    }
    if (validation.isSolved) {
      return [];
    }

    // Exact optimal solver for 1..6 move states (avoids Kociemba returning 9+ moves for a 2-turn cube!)
    const shortMoves = findShortestSolution(state);
    if (shortMoves !== null) {
      return shortMoves;
    }

    const kociemba = faceletsToKociembaString(state);
    if (!kociemba) {
      throw new Error('Could not read cube centers.');
    }

    try {
      const workerMoves = await this.solveWithWorker(kociemba);
      return simplifyMoves(workerMoves);
    } catch {
      // Safe fallback to main thread if worker bundling is unavailable in an environment
      const mod = await import('cubejs');
      const Cube = mod.default;
      Cube.initSolver();
      const cube = Cube.fromString(kociemba);
      const sol = cube.solve();
      return sol ? simplifyMoves(sol.trim().split(/\s+/).filter(Boolean)) : [];
    }
  }

  private solveWithWorker(kociemba: string): Promise<string[]> {
    return new Promise((resolve, reject) => {
      const worker = this.getWorker();
      const id = this.reqId++;
      this.pending.set(id, { resolve, reject });
      worker.postMessage({ id, type: 'solve', kociemba });
    });
  }
}

export const solverClient = new SolverClient();
