import assert from "node:assert";
import { describe, it } from "node:test";
import { optimizeRoute } from "@/lib/aco";
import { validateAcoParams, defaultAcoParams } from "@/lib/aco/params";
import { createSeededRandom } from "@/lib/aco/random";
import {
  hasUnreachablePairs,
  validateDistanceMatrix,
} from "@/lib/aco/distance-matrix";

describe("ACO default parameters", () => {
  it("validates default parameters as valid", () => {
    const result = validateAcoParams(defaultAcoParams());
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.errors.length, 0);
  });

  it("rejects negative alpha", () => {
    const result = validateAcoParams({ ...defaultAcoParams(), alpha: -1 });
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some((e) => e.field === "alpha"));
  });

  it("rejects rho above 1", () => {
    const result = validateAcoParams({ ...defaultAcoParams(), rho: 1.5 });
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some((e) => e.field === "rho"));
  });

  it("rejects zero ants", () => {
    const result = validateAcoParams({ ...defaultAcoParams(), ants: 0 });
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some((e) => e.field === "ants"));
  });
});

describe("ACO distance matrix", () => {
  it("detects unreachable pairs represented as null", () => {
    const matrix = [
      [0, null],
      [null, 0],
    ];
    assert.strictEqual(hasUnreachablePairs(matrix), true);
  });

  it("detects unreachable pairs represented as Infinity", () => {
    const matrix = [
      [0, Infinity],
      [Infinity, 0],
    ];
    assert.strictEqual(hasUnreachablePairs(matrix), true);
  });

  it("returns false for fully reachable matrix", () => {
    const matrix = [
      [0, 100],
      [100, 0],
    ];
    assert.strictEqual(hasUnreachablePairs(matrix), false);
  });

  it("converts null values to Infinity when validating", () => {
    const matrix = [
      [0, null],
      [null, 0],
    ];
    const validated = validateDistanceMatrix(matrix);
    assert.strictEqual(validated[0]?.[1], Infinity);
    assert.strictEqual(validated[1]?.[0], Infinity);
  });
});

describe("ACO seeded random", () => {
  it("produces deterministic sequence for fixed seed", () => {
    const random = createSeededRandom(12345);
    const a = random();
    const b = random();

    const random2 = createSeededRandom(12345);
    const a2 = random2();
    const b2 = random2();

    assert.strictEqual(a, a2);
    assert.strictEqual(b, b2);
  });
});

describe("ACO optimization", () => {
  it("returns direct start-end tour for empty destinations", () => {
    const matrix = [
      [0, 1000],
      [1000, 0],
    ];
    const result = optimizeRoute(
      { distanceMatrix: matrix, startIndex: 0, endIndex: 1 },
      defaultAcoParams()
    );

    assert.deepStrictEqual(result.bestTour, [0, 1]);
    assert.strictEqual(result.bestDistance, 1000);
  });

  it("returns start-customer-end for one destination", () => {
    const matrix = [
      [0, 500, 1200],
      [500, 0, 700],
      [1200, 700, 0],
    ];
    const result = optimizeRoute(
      { distanceMatrix: matrix, startIndex: 0, endIndex: 2 },
      defaultAcoParams()
    );

    assert.deepStrictEqual(result.bestTour, [0, 1, 2]);
    assert.strictEqual(result.bestDistance, 1200);
  });

  it("handles duplicate coordinates without crashing", () => {
    const matrix = [
      [0, 0, 100],
      [0, 0, 100],
      [100, 100, 0],
    ];

    assert.doesNotThrow(() => {
      optimizeRoute(
        { distanceMatrix: matrix, startIndex: 0, endIndex: 2 },
        defaultAcoParams()
      );
    });
  });

  it("throws clear error for unreachable matrix pairs", () => {
    const matrix = [
      [0, Infinity],
      [Infinity, 0],
    ];

    assert.throws(() => {
      optimizeRoute(
        { distanceMatrix: matrix, startIndex: 0, endIndex: 1 },
        defaultAcoParams()
      );
    });
  });

  it("produces deterministic output for fixed seed", () => {
    const matrix = [
      [0, 100, 200, 150],
      [100, 0, 250, 300],
      [200, 250, 0, 100],
      [150, 300, 100, 0],
    ];
    const params = { ...defaultAcoParams(), seed: 42, iterations: 50, ants: 5 };

    const first = optimizeRoute(
      { distanceMatrix: matrix, startIndex: 0, endIndex: 3 },
      params
    );
    const second = optimizeRoute(
      { distanceMatrix: matrix, startIndex: 0, endIndex: 3 },
      params
    );

    assert.deepStrictEqual(first.bestTour, second.bestTour);
    assert.strictEqual(first.bestDistance, second.bestDistance);
  });

  it("finds a shorter tour than a naive order for three customers", () => {
    const matrix = [
      [0, 100, 1000, 1000],
      [100, 0, 100, 1000],
      [1000, 100, 0, 100],
      [1000, 1000, 100, 0],
    ];
    const params = { ...defaultAcoParams(), seed: 7, iterations: 100, ants: 10 };

    const result = optimizeRoute(
      { distanceMatrix: matrix, startIndex: 0, endIndex: 3 },
      params
    );

    assert.deepStrictEqual(result.bestTour, [0, 1, 2, 3]);
    assert.strictEqual(result.bestDistance, 300);
  });
});
