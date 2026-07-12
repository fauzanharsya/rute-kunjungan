import { AcoError } from "@/lib/aco/types";

export function validateDistanceMatrix(
  matrix: (number | null)[][]
): number[][] {
  if (!Array.isArray(matrix) || matrix.length === 0) {
    throw new AcoError("INVALID_MATRIX", "Matrix jarak tidak valid");
  }

  const size = matrix.length;

  return matrix.map((row, rowIndex) => {
    if (!Array.isArray(row) || row.length !== size) {
      throw new AcoError(
        "INVALID_MATRIX",
        `Baris ${rowIndex} matrix tidak berbentuk persegi`
      );
    }

    return row.map((value, columnIndex) => {
      if (value === null || value === Infinity || Number.isNaN(value)) {
        return Infinity;
      }
      if (value < 0) {
        throw new AcoError(
          "INVALID_MATRIX",
          `Nilai matrix [${rowIndex}][${columnIndex}] tidak boleh negatif`
        );
      }
      return value;
    });
  });
}

export function hasUnreachablePairs(matrix: (number | null)[][]): boolean {
  return matrix.some((row) =>
    row.some((value) => value === null || value === Infinity)
  );
}
