import type { AcoParams } from "@/lib/aco/types";

export interface AcoValidationError {
  field: string;
  message: string;
}

export interface AcoValidationResult {
  valid: boolean;
  errors: AcoValidationError[];
}

export function defaultAcoParams(): AcoParams {
  return {
    alpha: 1,
    beta: 2,
    rho: 0.1,
    q: 100,
    iterations: 100,
    ants: 10,
    seed: 12345,
  };
}

export function validateAcoParams(params: AcoParams): AcoValidationResult {
  const errors: AcoValidationError[] = [];

  if (params.alpha <= 0) {
    errors.push({ field: "alpha", message: "alpha harus lebih besar dari 0" });
  }

  if (params.beta <= 0) {
    errors.push({ field: "beta", message: "beta harus lebih besar dari 0" });
  }

  if (params.rho < 0 || params.rho > 1) {
    errors.push({
      field: "rho",
      message: "rho harus berada di antara 0 dan 1",
    });
  }

  if (params.q <= 0) {
    errors.push({ field: "q", message: "q harus lebih besar dari 0" });
  }

  if (params.iterations <= 0) {
    errors.push({
      field: "iterations",
      message: "iterations harus lebih besar dari 0",
    });
  }

  if (params.ants <= 0) {
    errors.push({ field: "ants", message: "ants harus lebih besar dari 0" });
  }

  return { valid: errors.length === 0, errors };
}
