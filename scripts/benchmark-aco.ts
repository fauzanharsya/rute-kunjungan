import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { cpus, totalmem, type as osType, release } from "node:os";
import { performance } from "node:perf_hooks";
import { optimizeRoute } from "@/lib/aco";
import { defaultAcoParams } from "@/lib/aco/params";
import type { AcoParams } from "@/lib/aco/types";

type Point = { latitude: number; longitude: number };
type Scenario = { customers: number; points: Point[]; matrix: number[][] };

const OSRM_BASE_URL = process.env.OSRM_BASE_URL ?? "http://localhost:5000";
const SCENARIOS = [5, 10, 20, 30, 40, 50];
const QUALITY_ONLY = [6, 7, 8];
const WARMUP_RUNS = 3;
const MEASURED_RUNS = 30;
const BRUTE_FORCE_LIMIT = 8;
const OUTPUT_DIR = "docs/validation";
const MATRIX_FILE = `${OUTPUT_DIR}/aco-benchmark-matrices.json`;
const START: Point = { latitude: -6.2, longitude: 106.8166 };
const AREA = { minLat: -6.3, maxLat: -6.12, minLon: 106.72, maxLon: 106.95 };

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function customerPoints(count: number): Point[] {
  const random = mulberry32(2026 + count);
  return Array.from({ length: count }, () => ({
    latitude: AREA.minLat + random() * (AREA.maxLat - AREA.minLat),
    longitude: AREA.minLon + random() * (AREA.maxLon - AREA.minLon),
  }));
}

async function fetchMatrix(points: Point[]): Promise<number[][]> {
  const coordinates = points.map((p) => `${p.longitude},${p.latitude}`).join(";");
  const response = await fetch(`${OSRM_BASE_URL}/table/v1/driving/${coordinates}?annotations=distance`);
  if (!response.ok) throw new Error(`OSRM table gagal: ${response.status}`);
  const data = (await response.json()) as { code: string; distances: (number | null)[][] };
  if (data.code !== "Ok") throw new Error(`OSRM table gagal: ${data.code}`);
  return data.distances.map((row) =>
    row.map((value) => {
      if (value === null) throw new Error("Ada pasangan titik yang tidak terhubung jalan");
      return value;
    }),
  );
}

async function loadScenarios(): Promise<Scenario[]> {
  if (existsSync(MATRIX_FILE)) return JSON.parse(readFileSync(MATRIX_FILE, "utf8")) as Scenario[];
  const scenarios: Scenario[] = [];
  for (const customers of [...new Set([...SCENARIOS, ...QUALITY_ONLY])].sort((a, b) => a - b)) {
    const points = [START, ...customerPoints(customers), START];
    scenarios.push({ customers, points, matrix: await fetchMatrix(points) });
  }
  mkdirSync(OUTPUT_DIR, { recursive: true });
  writeFileSync(MATRIX_FILE, JSON.stringify(scenarios));
  return scenarios;
}

function apiParams(customers: number): AcoParams {
  return {
    ...defaultAcoParams(),
    iterations: Math.min(100, Math.max(20, customers * 20)),
    ants: Math.min(10, Math.max(2, customers + 1)),
  };
}

const cell = (matrix: number[][], from: number, to: number) => matrix[from]?.[to] ?? Infinity;

function tourDistance(matrix: number[][], tour: number[]): number {
  let total = 0;
  for (let i = 1; i < tour.length; i++) total += cell(matrix, tour[i - 1] ?? 0, tour[i] ?? 0);
  return total;
}

function bruteForce(matrix: number[][], customers: number): number {
  const ids = Array.from({ length: customers }, (_, i) => i + 1);
  const end = customers + 1;
  let best = Infinity;
  const permute = (last: number, rest: number[], partial: number) => {
    if (partial >= best) return;
    if (rest.length === 0) {
      best = Math.min(best, partial + cell(matrix, last, end));
      return;
    }
    rest.forEach((next, i) => {
      permute(next, [...rest.slice(0, i), ...rest.slice(i + 1)], partial + cell(matrix, last, next));
    });
  };
  permute(0, ids, 0);
  return best;
}

function stats(values: number[]) {
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (values.length - 1);
  return { mean, min: Math.min(...values), max: Math.max(...values), sd: Math.sqrt(variance) };
}

const round = (value: number, digits = 2) => Number(value.toFixed(digits));

async function main() {
  const scenarios = await loadScenarios();
  const timing = [];
  const quality = [];

  for (const scenario of scenarios) {
    const { customers, matrix } = scenario;
    const params = apiParams(customers);
    const input = { distanceMatrix: matrix, startIndex: 0, endIndex: customers + 1 };
    const result = optimizeRoute(input, params);
    const inputOrder = Array.from({ length: customers + 2 }, (_, i) => i);
    const inputDistance = tourDistance(matrix, inputOrder);
    const optimal = customers <= BRUTE_FORCE_LIMIT ? bruteForce(matrix, customers) : null;
    quality.push({
      customers,
      inputOrderKm: round(inputDistance / 1000),
      acoKm: round(result.bestDistance / 1000),
      reductionPercent: round(((inputDistance - result.bestDistance) / inputDistance) * 100),
      optimalKm: optimal === null ? null : round(optimal / 1000),
      gapPercent: optimal === null ? null : round(((result.bestDistance - optimal) / optimal) * 100),
    });

    if (!SCENARIOS.includes(customers)) continue;
    for (let i = 0; i < WARMUP_RUNS; i++) optimizeRoute(input, params);
    const durations: number[] = [];
    for (let i = 0; i < MEASURED_RUNS; i++) {
      const started = performance.now();
      optimizeRoute(input, params);
      durations.push(performance.now() - started);
    }
    const s = stats(durations);
    timing.push({
      customers,
      ants: params.ants,
      iterations: params.iterations,
      meanMs: round(s.mean, 3),
      minMs: round(s.min, 3),
      maxMs: round(s.max, 3),
      sdMs: round(s.sd, 3),
    });
  }

  const environment = {
    cpu: cpus()[0]?.model ?? "unknown",
    logicalCpus: cpus().length,
    memoryGb: round(totalmem() / 1024 ** 3, 1),
    os: `${osType()} ${release()}`,
    node: process.version,
    osrm: OSRM_BASE_URL,
    measuredRuns: MEASURED_RUNS,
    warmupRuns: WARMUP_RUNS,
    generatedAt: new Date().toISOString(),
  };
  writeFileSync(`${OUTPUT_DIR}/aco-benchmark-results.json`, JSON.stringify({ environment, timing, quality }, null, 2));
  console.table(timing);
  console.table(quality);
  console.log(environment);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
