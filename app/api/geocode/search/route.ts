import { searchNominatim } from "@/lib/nominatim/client";
import {
  errorResponse,
  successResponse,
  validationError,
} from "@/lib/api/response";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const query = searchParams.get("q");
  const limit = Number.parseInt(searchParams.get("limit") ?? "5", 10);

  if (!query || query.trim().length === 0) {
    return validationError([
      { field: "q", message: "Query pencarian wajib diisi." },
    ]);
  }

  try {
    const results = await searchNominatim(
      query,
      Number.isNaN(limit) ? 5 : limit,
      undefined,
      origin
    );
    const response = successResponse(results);
    response.headers.set("Cache-Control", "public, max-age=3600, s-maxage=86400");
    return response;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal melakukan pencarian geocode.";
    return errorResponse("PROVIDER_ERROR", message, 502);
  }
}
