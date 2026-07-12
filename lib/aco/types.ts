export interface AcoParams {
  alpha: number;
  beta: number;
  rho: number;
  q: number;
  iterations: number;
  ants: number;
  seed: number;
}

export interface AcoInput {
  distanceMatrix: (number | null)[][];
  startIndex: number;
  endIndex: number;
}

export interface AcoResult {
  bestTour: number[];
  bestDistance: number;
}

export class AcoError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "AcoError";
    this.code = code;
  }
}
