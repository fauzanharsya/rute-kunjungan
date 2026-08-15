import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createAccountVehicleFuelSettingsAdapter } from "@/lib/settings/account";
import {
  selectVehicleFuelSettingsAdapter,
  type VehicleFuelSettingsAdapter,
} from "@/lib/settings/client";
import { VehicleFuelSettingsError } from "@/lib/settings/errors";
import { createGuestVehicleFuelSettingsAdapter } from "@/lib/settings/guest";
import { createDefaultGuestEnvelope } from "@/lib/guest/types";
import type { VehicleFuelSettings } from "@/types/domain";

const settings: VehicleFuelSettings = {
  userId: "account-a",
  fuelConsumptionKmPerLiter: 38,
  fuelPricePerLiter: 13000,
  fuelType: "Pertamax",
  updatedAt: "2026-08-11T00:00:00.000Z",
};

function markerAdapter(
  marker: string,
  calls: string[],
): VehicleFuelSettingsAdapter {
  return {
    get: async () => {
      calls.push(`${marker}:get`);
      return settings;
    },
    update: async () => {
      calls.push(`${marker}:update`);
      return settings;
    },
  };
}

describe("vehicle fuel settings adapter selection", () => {
  it("selects only the adapter for the requested mode", async () => {
    const calls: string[] = [];
    const guest = markerAdapter("guest", calls);
    const account = markerAdapter("account", calls);

    assert.strictEqual(
      selectVehicleFuelSettingsAdapter("guest", { guest, account }),
      guest,
    );
    await selectVehicleFuelSettingsAdapter("account", {
      guest,
      account,
    }).get();
    assert.deepEqual(calls, ["account:get"]);
  });
});

describe("account vehicle fuel settings adapter", () => {
  it("uses authenticated GET and PUT and strictly parses success data", async () => {
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    const fetcher: typeof fetch = async (input, init) => {
      requests.push({ url: String(input), init });
      return new Response(JSON.stringify({ data: settings }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const adapter = createAccountVehicleFuelSettingsAdapter(fetcher);

    assert.deepEqual(await adapter.get(), settings);
    assert.deepEqual(await adapter.update(settings), settings);
    assert.equal(requests[0]?.url, "/api/settings/vehicle-fuel");
    assert.equal(requests[0]?.init?.method, undefined);
    assert.equal(requests[0]?.init?.cache, "no-store");
    assert.equal(requests[1]?.init?.method, "PUT");
    assert.equal(
      requests[1]?.init?.body,
      JSON.stringify({
        fuelConsumptionKmPerLiter: 38,
        fuelPricePerLiter: 13000,
        fuelType: "Pertamax",
      }),
    );
  });

  it("accepts the default GET shape without account metadata", async () => {
    const defaults = {
      fuelConsumptionKmPerLiter: 45,
      fuelPricePerLiter: 10000,
      fuelType: "Pertalite",
    };
    const adapter = createAccountVehicleFuelSettingsAdapter(async () =>
      new Response(JSON.stringify({ data: defaults }), { status: 200 }),
    );

    assert.deepEqual(await adapter.get(), defaults);
  });

  it("preserves controlled API errors and never invokes guest fallback", async () => {
    let guestCalls = 0;
    const account = createAccountVehicleFuelSettingsAdapter(async () =>
      new Response(
        JSON.stringify({
          error: {
            code: "UNAUTHORIZED",
            message: "Sesi tidak valid.",
            details: [{ field: "session", message: "Masuk kembali." }],
          },
        }),
        { status: 401 },
      ),
    );
    const selected = selectVehicleFuelSettingsAdapter("account", {
      account,
      guest: {
        get: async () => {
          guestCalls += 1;
          return settings;
        },
        update: async () => {
          guestCalls += 1;
          return settings;
        },
      },
    });

    await assert.rejects(
      () => selected.get(),
      (error: unknown) =>
        error instanceof VehicleFuelSettingsError &&
        error.code === "API_ERROR" &&
        error.apiCode === "UNAUTHORIZED" &&
        error.status === 401 &&
        Array.isArray(error.details),
    );
    assert.equal(guestCalls, 0);
  });

  it("returns a controlled network error with the original cause", async () => {
    const networkError = new TypeError("network unavailable");
    const adapter = createAccountVehicleFuelSettingsAdapter(async () => {
      throw networkError;
    });

    await assert.rejects(
      () => adapter.get(),
      (error: unknown) =>
        error instanceof VehicleFuelSettingsError &&
        error.code === "NETWORK_ERROR" &&
        error.cause === networkError,
    );
  });

  it("rejects malformed successful settings", async () => {
    const adapter = createAccountVehicleFuelSettingsAdapter(async () =>
      new Response(
        JSON.stringify({
          data: { ...settings, fuelConsumptionKmPerLiter: "38" },
        }),
        { status: 200 },
      ),
    );

    await assert.rejects(
      () => adapter.get(),
      (error: unknown) =>
        error instanceof VehicleFuelSettingsError &&
        error.code === "INVALID_RESPONSE",
    );
  });
});

describe("guest vehicle fuel settings adapter", () => {
  it("updates only vehicleFuelSettings in the existing envelope", async () => {
    const envelope = createDefaultGuestEnvelope(
      new Date("2026-08-10T00:00:00.000Z"),
    );
    envelope.customers = [
      {
        id: "customer-a",
        name: "Pelanggan A",
        address: "Jl. A",
        latitude: -6.2,
        longitude: 106.8,
        createdAt: "2026-08-10T00:00:00.000Z",
        updatedAt: "2026-08-10T00:00:00.000Z",
      },
    ];
    envelope.importState.lastPromptedUserId = "account-a";
    let written = envelope;
    const adapter = createGuestVehicleFuelSettingsAdapter({
      readEnvelope: () => ({ envelope, isNew: false }),
      writeEnvelope: (next) => {
        written = next;
      },
      now: () => new Date("2026-08-11T01:02:03.000Z"),
    });

    const updated = await adapter.update(settings);

    assert.deepEqual(written.customers, envelope.customers);
    assert.deepEqual(written.importState, envelope.importState);
    assert.strictEqual(written.history, envelope.history);
    assert.deepEqual(written.vehicleFuelSettings, updated);
    assert.deepEqual(updated, {
      fuelConsumptionKmPerLiter: 38,
      fuelPricePerLiter: 13000,
      fuelType: "Pertamax",
      updatedAt: "2026-08-11T01:02:03.000Z",
    });
  });
});
