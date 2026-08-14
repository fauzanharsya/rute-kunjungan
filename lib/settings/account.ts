import type { VehicleFuelSettingsAdapter } from "@/lib/settings/client";
import { VehicleFuelSettingsError } from "@/lib/settings/errors";
import {
  getSettingsApiData,
  isSettingsApiErrorBody,
  parseApiErrorDetails,
  parseVehicleFuelSettings,
} from "@/lib/settings/parsing";
import type { VehicleFuelSettings } from "@/types/domain";

async function readBody(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch (error) {
    throw new VehicleFuelSettingsError(
      "Respons layanan pengaturan tidak valid.",
      "INVALID_RESPONSE",
      { status: response.status, cause: error },
    );
  }
}

async function requestSettings(
  fetcher: typeof fetch,
  init?: RequestInit,
): Promise<VehicleFuelSettings> {
  let response: Response;
  try {
    response = await fetcher("/api/settings/vehicle-fuel", init);
  } catch (error) {
    if (error instanceof VehicleFuelSettingsError) throw error;
    throw new VehicleFuelSettingsError(
      "Layanan pengaturan tidak dapat dihubungi.",
      "NETWORK_ERROR",
      { cause: error },
    );
  }

  const body = await readBody(response);
  if (!response.ok) {
    if (isSettingsApiErrorBody(body)) {
      throw new VehicleFuelSettingsError(
        typeof body.error.message === "string"
          ? body.error.message
          : "Permintaan pengaturan gagal.",
        "API_ERROR",
        {
          apiCode:
            typeof body.error.code === "string" ? body.error.code : undefined,
          status: response.status,
          details: parseApiErrorDetails(body.error.details),
        },
      );
    }
    throw new VehicleFuelSettingsError(
      "Permintaan pengaturan gagal.",
      "API_ERROR",
      { status: response.status },
    );
  }

  const settings = parseVehicleFuelSettings(getSettingsApiData(body));
  if (!settings) {
    throw new VehicleFuelSettingsError(
      "Data pengaturan dari layanan tidak valid.",
      "INVALID_RESPONSE",
      { status: response.status },
    );
  }
  return settings;
}

export function createAccountVehicleFuelSettingsAdapter(
  fetcher: typeof fetch = fetch,
): VehicleFuelSettingsAdapter {
  return {
    get: () =>
      requestSettings(fetcher, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      }),
    update: (settings) =>
      requestSettings(fetcher, {
        method: "PUT",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fuelConsumptionKmPerLiter: settings.fuelConsumptionKmPerLiter,
          fuelPricePerLiter: settings.fuelPricePerLiter,
          fuelType: settings.fuelType,
        }),
      }),
  };
}
