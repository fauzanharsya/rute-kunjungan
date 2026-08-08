import { env } from "@/lib/env";
import { isRouteGeometry, type RouteGeometry } from "@/types/domain";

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
  geometry: RouteGeometry;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseRouteLeg(value: unknown): OsrmRouteLeg | null {
  if (!isRecord(value)) return null;
  if (
    typeof value.distance !== "number" ||
    !Number.isFinite(value.distance) ||
    typeof value.duration !== "number" ||
    !Number.isFinite(value.duration) ||
    !Array.isArray(value.steps)
  ) {
    return null;
  }

  return {
    distance: value.distance,
    duration: value.duration,
    steps: value.steps,
  };
}

function parseRoute(value: unknown): OsrmRoute | null {
  if (!isRecord(value) || !isRouteGeometry(value.geometry)) return null;
  if (
    typeof value.distance !== "number" ||
    !Number.isFinite(value.distance) ||
    typeof value.duration !== "number" ||
    !Number.isFinite(value.duration) ||
    !Array.isArray(value.legs)
  ) {
    return null;
  }

  const legs = value.legs.map(parseRouteLeg);
  if (legs.some((leg) => leg === null)) return null;

  return {
    distance: value.distance,
    duration: value.duration,
    legs: legs.filter((leg): leg is OsrmRouteLeg => leg !== null),
    geometry: value.geometry,
  };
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
  url.searchParams.set("geometries", "geojson");
  url.searchParams.set("generate_hints", "false");

  const response = await fetch(url.toString(), { method: "GET" });

  if (!response.ok) {
    throw buildOsrmError(`OSRM route request failed with status ${response.status}`);
  }

  const data: unknown = await response.json();

  if (!isRecord(data) || data.code !== "Ok") {
    const message =
      isRecord(data) && typeof data.message === "string"
        ? data.message
        : "Respons rute OSRM tidak valid.";
    throw buildOsrmError(message);
  }

  if (!Array.isArray(data.routes) || data.routes.length === 0) {
    throw buildOsrmError("Geometri rute dari OSRM tidak tersedia atau tidak valid.");
  }

  const routes = data.routes.map(parseRoute);
  if (routes.some((route) => route === null)) {
    throw buildOsrmError("Geometri rute dari OSRM tidak tersedia atau tidak valid.");
  }

  return {
    routes: routes.filter((route): route is OsrmRoute => route !== null),
  };
}

export function hasUnreachablePairs(matrix: (number | null)[][]): boolean {
  return matrix.some((row) => row.some((value) => value === null));
}
