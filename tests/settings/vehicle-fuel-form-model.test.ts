import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createVehicleFuelFormDraft,
  toVehicleFuelSettings,
  validateVehicleFuelFormDraft,
} from "@/components/settings/vehicle-fuel-form-model";

describe("vehicle fuel settings form model", () => {
  it("creates a draft from persisted account or guest settings", () => {
    assert.deepEqual(
      createVehicleFuelFormDraft({
        fuelConsumptionKmPerLiter: 38.5,
        fuelPricePerLiter: 12900,
        fuelType: "Pertamax",
      }),
      {
        fuelConsumption: "38.5",
        fuelPrice: "12900",
        fuelType: "Pertamax",
      },
    );
  });

  it("rejects empty, zero, negative, and missing values", () => {
    assert.deepEqual(
      validateVehicleFuelFormDraft({
        fuelConsumption: "0",
        fuelPrice: "-1",
        fuelType: " ",
      }),
      {
        fuelConsumption: "Konsumsi BBM harus lebih dari 0.",
        fuelPrice: "Harga BBM harus lebih dari 0.",
        fuelType: "Pilih jenis BBM.",
      },
    );

    assert.equal(
      toVehicleFuelSettings({
        fuelConsumption: "",
        fuelPrice: "10000",
        fuelType: "Pertalite",
      }),
      null,
    );
  });

  it("converts valid numeric input into the shared settings contract", () => {
    assert.deepEqual(
      toVehicleFuelSettings({
        fuelConsumption: "55",
        fuelPrice: "6800",
        fuelType: "Biosolar",
      }),
      {
        fuelConsumptionKmPerLiter: 55,
        fuelPricePerLiter: 6800,
        fuelType: "Biosolar",
      },
    );
  });
});
