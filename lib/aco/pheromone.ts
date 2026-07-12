export type PheromoneMatrix = number[][];

export function initializePheromone(
  size: number,
  initialValue: number
): PheromoneMatrix {
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => initialValue)
  );
}

export function evaporatePheromone(
  pheromone: PheromoneMatrix,
  rho: number
): PheromoneMatrix {
  const factor = 1 - rho;
  return pheromone.map((row) => row.map((value) => value * factor));
}

export function depositPheromone(
  pheromone: PheromoneMatrix,
  tours: Array<{ tour: number[]; distance: number }>,
  q: number
): PheromoneMatrix {
  const size = pheromone.length;
  const updated = pheromone.map((row) => [...row]);

  for (const { tour, distance } of tours) {
    if (distance <= 0 || !Number.isFinite(distance)) {
      continue;
    }

    const deposit = q / distance;

    for (let index = 0; index < tour.length - 1; index++) {
      const from = tour[index];
      const to = tour[index + 1];

      if (
        from !== undefined &&
        to !== undefined &&
        from >= 0 &&
        from < size &&
        to >= 0 &&
        to < size
      ) {
        const fromRow = updated[from];
        const toRow = updated[to];
        if (!fromRow || !toRow) continue;
        const current = fromRow[to] ?? 0;
        const mirrored = toRow[from] ?? 0;
        fromRow[to] = current + deposit;
        toRow[from] = mirrored + deposit;
      }
    }
  }

  return updated;
}
