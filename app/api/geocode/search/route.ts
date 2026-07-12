import { searchNominatim } from "@/lib/nominatim/client";
import {
  errorResponse,
  successResponse,
  validationError,
} from "@/lib/api/response";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q");
  const limit = Number.parseInt(searchParams.get("limit") ?? "5", 10);

  if (!query || query.trim().length === 0) {
    return validationError([
      { field: "q", message: "Query pencarian wajib diisi." },
    ]);
  }

  try {
    const results = await searchNominatim(query, Number.isNaN(limit) ? 5 : limit);
    return successResponse(results);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal melakukan pencarian geocode.";
    return errorResponse("PROVIDER_ERROR", message, 502);
  }
}
