import type { AcoInput, AcoParams, AcoResult } from "@/lib/aco/types";
import { AcoError } from "@/lib/aco/types";
import { validateAcoParams } from "@/lib/aco/params";
import { createSeededRandom } from "@/lib/aco/random";
import { validateDistanceMatrix } from "@/lib/aco/distance-matrix";
import {
  initializePheromone,
  evaporatePheromone,
  depositPheromone,
} from "@/lib/aco/pheromone";
import { constructTour, calculateTourDistance } from "@/lib/aco/construction";

export function optimizeRoute(input: AcoInput, params: AcoParams): AcoResult {
  const paramValidation = validateAcoParams(params);
  if (!paramValidation.valid) {
    const firstError = paramValidation.errors[0];
    throw new AcoError(
      "INVALID_PARAMS",
      firstError ? firstError.message : "Parameter ACO tidak valid"
    );
  }

  const distanceMatrix = validateDistanceMatrix(input.distanceMatrix);
  const size = distanceMatrix.length;

  if (size === 0) {
    throw new AcoError("EMPTY_MATRIX", "Matrix jarak kosong");
  }

  if (
    input.startIndex < 0 ||
    input.startIndex >= size ||
    input.endIndex < 0 ||
    input.endIndex >= size
  ) {
    throw new AcoError("INVALID_INDEX", "Indeks titik awal atau akhir tidak valid");
  }

  if (size === 2) {
    const directDistance = distanceMatrix[input.startIndex]?.[input.endIndex];
    if (directDistance === undefined || !Number.isFinite(directDistance)) {
      throw new AcoError("UNREACHABLE", "Titik awal dan akhir tidak terhubung");
    }
    return {
      bestTour: [input.startIndex, input.endIndex],
      bestDistance: directDistance,
    };
  }

  const random = createSeededRandom(params.seed);
  const tau0 = 1 / (size * params.q);
  let pheromone = initializePheromone(size, tau0);

  let bestTour: number[] = [];
  let bestDistance = Infinity;

  for (let iteration = 0; iteration < params.iterations; iteration++) {
    const iterationTours: Array<{ tour: number[]; distance: number }> = [];

    for (let ant = 0; ant < params.ants; ant++) {
      try {
        const tour = constructTour(
          distanceMatrix,
          pheromone,
          input.startIndex,
          input.endIndex,
          params.alpha,
          params.beta,
          random
        );
        const distance = calculateTourDistance(tour, distanceMatrix);
        iterationTours.push({ tour, distance });

        if (distance < bestDistance) {
          bestDistance = distance;
          bestTour = [...tour];
        }
      } catch (error) {
        if (error instanceof AcoError && error.code === "UNREACHABLE") {
          throw error;
        }
      }
    }

    pheromone = evaporatePheromone(pheromone, params.rho);
    pheromone = depositPheromone(pheromone, iterationTours, params.q);
  }

  if (!Number.isFinite(bestDistance) || bestTour.length === 0) {
    throw new AcoError("UNREACHABLE", "Tidak dapat menemukan rute yang valid");
  }

  return { bestTour, bestDistance };
}
