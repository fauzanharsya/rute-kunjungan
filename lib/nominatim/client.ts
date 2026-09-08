import { env } from "@/lib/env";

export interface NominatimSearchResult {
  label: string;
  address: string;
  latitude: number;
  longitude: number;
}

export interface NominatimReverseResult {
  label: string;
  address: string;
  latitude: number;
  longitude: number;
}

interface NominatimSearchRawItem {
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
}

interface NominatimReverseRaw {
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
}

function buildNominatimHeaders(referer: string): Record<string, string> {
  return {
    Accept: "application/json",
    "User-Agent": `RuteKunjungan/0.1 (contact: ${env.nominatimContactEmail})`,
    Referer: referer,
  };
}

function buildNominatimError(message: string): Error {
  return new Error(message);
}

function parseLatLng(lat: string, lon: string): { latitude: number; longitude: number } {
  const latitude = Number.parseFloat(lat);
  const longitude = Number.parseFloat(lon);

  if (Number.isNaN(latitude) || Number.isNaN(longitude)) {
    throw buildNominatimError("Nominatim returned invalid coordinates");
  }

  return { latitude, longitude };
}

export async function searchNominatim(
  query: string,
  limit = 5,
  baseUrl = env.nominatimBaseUrl,
  referer = "https://rutekunjungan.com"
): Promise<NominatimSearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length === 0) {
    return [];
  }

  const url = new URL(`${baseUrl}/search`);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("q", trimmed);
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("addressdetails", "1");

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: buildNominatimHeaders(referer),
  });

  if (!response.ok) {
    throw buildNominatimError(
      `Nominatim search request failed with status ${response.status}`
    );
  }

  const data = (await response.json()) as NominatimSearchRawItem[];

  if (!Array.isArray(data)) {
    throw buildNominatimError("Nominatim search returned unexpected response");
  }

  return data.map((item) => {
    const { latitude, longitude } = parseLatLng(item.lat, item.lon);
    return {
      label: item.name && item.name.length > 0 ? item.name : item.display_name,
      address: item.display_name,
      latitude,
      longitude,
    };
  });
}

export async function reverseNominatim(
  latitude: number,
  longitude: number,
  baseUrl = env.nominatimBaseUrl,
  referer = "https://rutekunjungan.com"
): Promise<NominatimReverseResult | null> {
  const url = new URL(`${baseUrl}/reverse`);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("lat", String(latitude));
  url.searchParams.set("lon", String(longitude));
  url.searchParams.set("addressdetails", "1");

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: buildNominatimHeaders(referer),
  });

  if (!response.ok) {
    throw buildNominatimError(
      `Nominatim reverse request failed with status ${response.status}`
    );
  }

  const data = (await response.json()) as NominatimReverseRaw | { error?: string };

  if ("error" in data && typeof data.error === "string") {
    return null;
  }

  const raw = data as NominatimReverseRaw;
  if (
    typeof raw.display_name !== "string" ||
    typeof raw.lat !== "string" ||
    typeof raw.lon !== "string"
  ) {
    throw buildNominatimError("Nominatim reverse returned unexpected response");
  }

  const coords = parseLatLng(raw.lat, raw.lon);
  return {
    label: raw.name && raw.name.length > 0 ? raw.name : raw.display_name,
    address: raw.display_name,
    latitude: coords.latitude,
    longitude: coords.longitude,
  };
}
