import { fetchOsrmRoute } from "@/lib/osrm/client";
import {
  errorResponse,
  successResponse,
  validationError,
} from "@/lib/api/response";

interface CoordinateInput {
  latitude: number;
  longitude: number;
}

function validateCoordinates(
  coordinates: unknown
): coordinates is CoordinateInput[] {
  if (!Array.isArray(coordinates) || coordinates.length < 2) {
    return false;
  }

  return coordinates.every(
    (coordinate) =>
      typeof coordinate === "object" &&
      coordinate !== null &&
      typeof (coordinate as CoordinateInput).latitude === "number" &&
      typeof (coordinate as CoordinateInput).longitude === "number"
  );
}

export async function POST(request: Request) {
  let body: { coordinates?: unknown };

  try {
    body = (await request.json()) as { coordinates?: unknown };
  } catch {
    return validationError([
      { field: "body", message: "Body request harus berupa JSON yang valid." },
    ]);
  }

  if (!validateCoordinates(body.coordinates)) {
    return validationError([
      {
        field: "coordinates",
        message: "Koordinat tidak valid, minimal dua titik.",
      },
    ]);
  }

  try {
    const result = await fetchOsrmRoute(body.coordinates);
    return successResponse(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal mengambil data OSRM.";
    return errorResponse("PROVIDER_ERROR", message, 502);
  }
}
