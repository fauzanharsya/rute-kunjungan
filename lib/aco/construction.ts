import { AcoError } from "@/lib/aco/types";
import type { PheromoneMatrix } from "@/lib/aco/pheromone";
import type { RandomFunction } from "@/lib/aco/random";

interface Candidate {
  index: number;
  score: number;
}

export function selectNextNode(
  candidates: Candidate[],
  random: RandomFunction
): number {
  const totalScore = candidates.reduce((sum, candidate) => sum + candidate.score, 0);

  if (totalScore <= 0 || !Number.isFinite(totalScore)) {
    const first = candidates[0];
    if (!first) {
      throw new AcoError("NO_CANDIDATE", "Tidak ada kandidat rute yang tersedia");
    }
    return first.index;
  }

  let threshold = random() * totalScore;

  for (const candidate of candidates) {
    threshold -= candidate.score;
    if (threshold <= 0) {
      return candidate.index;
    }
  }

  const last = candidates[candidates.length - 1];
  if (!last) {
    throw new AcoError("NO_CANDIDATE", "Tidak ada kandidat rute yang tersedia");
  }
  return last.index;
}

export function constructTour(
  distanceMatrix: number[][],
  pheromone: PheromoneMatrix,
  startIndex: number,
  endIndex: number,
  alpha: number,
  beta: number,
  random: RandomFunction
): number[] {
  const size = distanceMatrix.length;
  const tour: number[] = [startIndex];
  const visited = new Set([startIndex]);

  while (tour.length < size) {
    const current = tour[tour.length - 1];
    if (current === undefined) {
      throw new AcoError("INVALID_TOUR", "Tour konstruksi tidak valid");
    }

    const candidates: Candidate[] = [];

    for (let next = 0; next < size; next++) {
      if (visited.has(next)) {
        continue;
      }

      if (tour.length < size - 1 && next === endIndex) {
        continue;
      }

      const distance = distanceMatrix[current]?.[next] ?? Infinity;

      if (!Number.isFinite(distance)) {
        continue;
      }

      const tau = pheromone[current]?.[next] ?? 0;
      const eta = distance <= 0 ? 1e9 : 1 / distance;
      const score = Math.pow(tau, alpha) * Math.pow(eta, beta);

      candidates.push({ index: next, score });
    }

    if (candidates.length === 0) {
      throw new AcoError(
        "UNREACHABLE",
        "Tidak dapat membentuk rute karena ada pasangan lokasi yang tidak terhubung"
      );
    }

    const nextNode = selectNextNode(candidates, random);
    tour.push(nextNode);
    visited.add(nextNode);
  }

  return tour;
}

export function calculateTourDistance(
  tour: number[],
  distanceMatrix: number[][]
): number {
  let total = 0;

  for (let index = 0; index < tour.length - 1; index++) {
    const from = tour[index];
    const to = tour[index + 1];

    if (from === undefined || to === undefined) {
      throw new AcoError("INVALID_TOUR", "Tour tidak lengkap");
    }

    const distance = distanceMatrix[from]?.[to];

    if (distance === undefined || !Number.isFinite(distance)) {
      throw new AcoError(
        "UNREACHABLE",
        `Tidak ada jalur dari ${from} ke ${to}`
      );
    }

    total += distance;
  }

  return total;
}
