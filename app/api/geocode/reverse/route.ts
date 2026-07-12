import { reverseNominatim } from "@/lib/nominatim/client";
import {
  errorResponse,
  notFoundError,
  successResponse,
  validationError,
} from "@/lib/api/response";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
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
    const result = await reverseNominatim(latitude, longitude);

    if (!result) {
      return notFoundError("Tidak ditemukan alamat untuk koordinat tersebut.");
    }

    return successResponse(result);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal melakukan reverse geocoding.";
    return errorResponse("PROVIDER_ERROR", message, 502);
  }
}
