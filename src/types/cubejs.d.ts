declare module 'cubejs' {
  interface CubeInstance {
    move(str: string): this;
    asString(): string;
    isSolved(): boolean;
    solve(maxDepth?: number): string;
    clone(): CubeInstance;
    toJSON(): { center: number[]; cp: number[]; co: number[]; ep: number[]; eo: number[] };
  }

  interface CubeStatic {
    new (): CubeInstance;
    initSolver(): void;
    fromString(str: string): CubeInstance;
    random(): CubeInstance;
    scramble(): string;
    inverse(alg: string): string;
  }

  const Cube: CubeStatic;
  export default Cube;
}
