import { reverseNominatim } from "@/lib/nominatim/client";
import {
  errorResponse,
  notFoundError,
  successResponse,
  validationError,
} from "@/lib/api/response";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const latParam = searchParams.get("lat");
  const lngParam = searchParams.get("lng");

  if (!latParam || !lngParam) {
    return validationError([
      { field: "lat/lng", message: "Latitude dan longitude wajib diisi." },
    ]);
  }

  const latitude = Number.parseFloat(latParam);
  const longitude = Number.parseFloat(lngParam);

  if (Number.isNaN(latitude) || Number.isNaN(longitude)) {
    return validationError([
      { field: "lat/lng", message: "Latitude dan longitude harus berupa angka." },
    ]);
  }

  try {
    const result = await reverseNominatim(latitude, longitude, undefined, origin);

    if (!result) {
      return notFoundError("Tidak ditemukan alamat untuk koordinat tersebut.");
    }

    const response = successResponse(result);
    response.headers.set("Cache-Control", "public, max-age=3600, s-maxage=86400");
    return response;
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal melakukan reverse geocoding.";
    return errorResponse("PROVIDER_ERROR", message, 502);
  }
}
