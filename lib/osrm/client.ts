import { env } from "@/lib/env";

export interface OsrmCoordinate {
  latitude: number;
  longitude: number;
}

export interface OsrmTableResponse {
  distancesMeters: (number | null)[][];
  durationsSeconds: (number | null)[][];
}

export interface OsrmRouteLeg {
  distance: number;
  duration: number;
  steps: unknown[];
}

export interface OsrmRoute {
  distance: number;
  duration: number;
  legs: OsrmRouteLeg[];
  geometry: string;
}

export interface OsrmRouteResponse {
  routes: OsrmRoute[];
}

function formatCoordinate(coordinate: OsrmCoordinate): string {
  return `${coordinate.longitude},${coordinate.latitude}`;
}

function joinCoordinates(coordinates: OsrmCoordinate[]): string {
  return coordinates.map(formatCoordinate).join(";");
}

function buildOsrmError(message: string): Error {
  return new Error(message);
}

export async function fetchOsrmTable(
  coordinates: OsrmCoordinate[],
  baseUrl = env.osrmBaseUrl
): Promise<OsrmTableResponse> {
  if (coordinates.length === 0) {
    return { distancesMeters: [], durationsSeconds: [] };
  }

  const url = new URL(`${baseUrl}/table/v1/driving/${joinCoordinates(coordinates)}`);
  url.searchParams.set("annotations", "distance,duration");
  url.searchParams.set("generate_hints", "false");

  const response = await fetch(url.toString(), { method: "GET" });

  if (!response.ok) {
    throw buildOsrmError(`OSRM table request failed with status ${response.status}`);
  }

  const data = (await response.json()) as {
    code: string;
    message?: string;
    distances?: (number | null)[][];
    durations?: (number | null)[][];
  };

  if (data.code !== "Ok") {
    throw buildOsrmError(data.message ?? `OSRM table error: ${data.code}`);
  }

  if (!Array.isArray(data.distances) || !Array.isArray(data.durations)) {
    throw buildOsrmError("OSRM table response missing distance or duration matrices");
  }

  return {
    distancesMeters: data.distances,
    durationsSeconds: data.durations,
  };
}

export async function fetchOsrmRoute(
  coordinates: OsrmCoordinate[],
  baseUrl = env.osrmBaseUrl
): Promise<OsrmRouteResponse> {
  if (coordinates.length < 2) {
    throw buildOsrmError("OSRM route requires at least two coordinates");
  }

  const url = new URL(`${baseUrl}/route/v1/driving/${joinCoordinates(coordinates)}`);
  url.searchParams.set("overview", "full");
  url.searchParams.set("geometries", "polyline");
  url.searchParams.set("generate_hints", "false");

  const response = await fetch(url.toString(), { method: "GET" });

  if (!response.ok) {
    throw buildOsrmError(`OSRM route request failed with status ${response.status}`);
  }

  const data = (await response.json()) as {
    code: string;
    message?: string;
    routes?: OsrmRoute[];
  };

  if (data.code !== "Ok") {
    throw buildOsrmError(data.message ?? `OSRM route error: ${data.code}`);
  }

  if (!Array.isArray(data.routes) || data.routes.length === 0) {
    throw buildOsrmError("OSRM route response contains no routes");
  }

  return { routes: data.routes };
}

export function hasUnreachablePairs(matrix: (number | null)[][]): boolean {
  return matrix.some((row) => row.some((value) => value === null));
}
