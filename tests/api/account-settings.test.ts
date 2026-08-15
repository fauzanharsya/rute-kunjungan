import assert from "node:assert";
import { before, describe, it } from "node:test";
import type { SavedAddress, VehicleFuelSettings } from "@/types/domain";
import type { AddressInput } from "@/lib/validation/domain";

interface AddressCollectionHandlers {
  handleGetAddresses: (
    request: Request,
    deps: {
      getAuthenticatedUser: () => Promise<{ id: string } | null>;
      listSavedAddresses: (userId: string) => Promise<SavedAddress[]>;
    }
  ) => Promise<Response>;
  handleCreateAddress: (
    request: Request,
    deps: {
      getAuthenticatedUser: () => Promise<{ id: string } | null>;
      createSavedAddress: (input: {
        userId: string;
        data: AddressInput;
      }) => Promise<SavedAddress>;
      validateAddressInput: (input: unknown) => {
        valid: boolean;
        errors: Array<{ field: string; message: string }>;
      };
    }
  ) => Promise<Response>;
}

interface AddressDetailHandlers {
  handleGetAddress: (
    request: Request,
    addressId: string,
    deps: {
      getAuthenticatedUser: () => Promise<{ id: string } | null>;
      getSavedAddress: (input: {
        userId: string;
        addressId: string;
      }) => Promise<SavedAddress | null>;
    }
  ) => Promise<Response>;
  handleUpdateAddress: (
    request: Request,
    addressId: string,
    deps: {
      getAuthenticatedUser: () => Promise<{ id: string } | null>;
      getSavedAddress: (input: {
        userId: string;
        addressId: string;
      }) => Promise<SavedAddress | null>;
      updateSavedAddress: (input: {
        userId: string;
        addressId: string;
        data: Partial<AddressInput>;
      }) => Promise<SavedAddress>;
      validateAddressInput: (input: unknown) => {
        valid: boolean;
        errors: Array<{ field: string; message: string }>;
      };
    }
  ) => Promise<Response>;
  handleDeleteAddress: (
    request: Request,
    addressId: string,
    deps: {
      getAuthenticatedUser: () => Promise<{ id: string } | null>;
      getSavedAddress: (input: {
        userId: string;
        addressId: string;
      }) => Promise<SavedAddress | null>;
      deleteSavedAddress: (input: {
        userId: string;
        addressId: string;
      }) => Promise<SavedAddress>;
      isSavedAddressInActiveServerDraft: (addressId: string) => boolean;
    }
  ) => Promise<Response>;
}

interface VehicleFuelHandlers {
  handleGetVehicleFuelSettings: (
    request: Request,
    deps: {
      getAuthenticatedUser: () => Promise<{ id: string } | null>;
      getVehicleFuelSettings: (userId: string) => Promise<VehicleFuelSettings>;
    }
  ) => Promise<Response>;
  handlePutVehicleFuelSettings: (
    request: Request,
    deps: {
      getAuthenticatedUser: () => Promise<{ id: string } | null>;
      upsertVehicleFuelSettings: (input: {
        userId: string;
        data: VehicleFuelSettings;
      }) => Promise<VehicleFuelSettings>;
      validateVehicleFuelSettings: (input: unknown) => {
        valid: boolean;
        errors: Array<{ field: string; message: string }>;
      };
    }
  ) => Promise<Response>;
}

let addressCollection: AddressCollectionHandlers;
let addressDetail: AddressDetailHandlers;
let vehicleFuel: VehicleFuelHandlers;

function setupEnvironment(): void {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
  process.env.DATABASE_URL = "postgresql://localhost";
  process.env.DIRECT_URL = "postgresql://localhost";
  process.env.OSRM_BASE_URL = "http://localhost:5000";
  process.env.NOMINATIM_BASE_URL = "http://localhost:8080";
}

const userA = { id: "user-a" };
const addressA: SavedAddress = {
  id: "addr-a",
  userId: userA.id,
  label: "Toko Utama",
  category: "toko",
  address: "Jl. Mawar No. 1",
  latitude: -6.2,
  longitude: 106.8,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};
const settingsA: VehicleFuelSettings = {
  userId: userA.id,
  fuelConsumptionKmPerLiter: 45,
  fuelPricePerLiter: 10000,
  fuelType: "Pertalite",
};

before(async () => {
  setupEnvironment();
  const collectionModule = await import("../../app/api/addresses/route");
  const detailModule = await import("../../app/api/addresses/[addressId]/route");
  const settingsModule = await import("../../app/api/settings/vehicle-fuel/route");

  addressCollection = {
    handleGetAddresses: collectionModule.handleGetAddresses,
    handleCreateAddress: collectionModule.handleCreateAddress,
  };

  addressDetail = {
    handleGetAddress: detailModule.handleGetAddress,
    handleUpdateAddress: detailModule.handleUpdateAddress,
    handleDeleteAddress: detailModule.handleDeleteAddress,
  };

  vehicleFuel = {
    handleGetVehicleFuelSettings: settingsModule.handleGetVehicleFuelSettings,
    handlePutVehicleFuelSettings: settingsModule.handlePutVehicleFuelSettings,
  };
});

describe("GET /api/addresses", () => {
  it("returns addresses scoped to authenticated user", async () => {
    const listSavedAddresses = async (userId: string) => {
      assert.strictEqual(userId, userA.id);
      return [addressA];
    };

    const response = await addressCollection.handleGetAddresses(
      new Request("http://localhost/api/addresses"),
      {
        getAuthenticatedUser: async () => userA,
        listSavedAddresses,
      }
    );

    assert.strictEqual(response.status, 200);
    const body = (await response.json()) as { data: SavedAddress[] };
    assert.strictEqual(body.data.length, 1);
    assert.strictEqual(body.data[0]?.id, addressA.id);
  });

  it("returns 401 when not authenticated", async () => {
    const response = await addressCollection.handleGetAddresses(
      new Request("http://localhost/api/addresses"),
      {
        getAuthenticatedUser: async () => null,
        listSavedAddresses: async () => [],
      }
    );

    assert.strictEqual(response.status, 401);
  });
});

describe("POST /api/addresses", () => {
  it("creates an address for authenticated user", async () => {
    const input: AddressInput = {
      label: "Gudang",
      category: "gudang",
      address: "Jl. Melati No. 2",
      latitude: -6.21,
      longitude: 106.81,
    };

    const createSavedAddress = async (params: { userId: string; data: AddressInput }) => {
      assert.strictEqual(params.userId, userA.id);
      assert.strictEqual(params.data.label, input.label);
      return { ...addressA, ...params.data, id: "addr-new" };
    };

    const response = await addressCollection.handleCreateAddress(
      new Request("http://localhost/api/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }),
      {
        getAuthenticatedUser: async () => userA,
        createSavedAddress,
        validateAddressInput: () => ({ valid: true, errors: [] }),
      }
    );

    assert.strictEqual(response.status, 201);
    const body = (await response.json()) as { data: SavedAddress };
    assert.strictEqual(body.data.label, "Gudang");
  });

  it("returns 400 for invalid input", async () => {
    const response = await addressCollection.handleCreateAddress(
      new Request("http://localhost/api/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: "" }),
      }),
      {
        getAuthenticatedUser: async () => userA,
        createSavedAddress: async () => addressA,
        validateAddressInput: () => ({
          valid: false,
          errors: [{ field: "label", message: "Label wajib diisi." }],
        }),
      }
    );

    assert.strictEqual(response.status, 400);
  });
});

describe("GET /api/addresses/{addressId}", () => {
  it("returns owned address", async () => {
    const getSavedAddress = async (input: { userId: string; addressId: string }) => {
      assert.strictEqual(input.userId, userA.id);
      assert.strictEqual(input.addressId, addressA.id);
      return addressA;
    };

    const response = await addressDetail.handleGetAddress(
      new Request("http://localhost/api/addresses/addr-a"),
      addressA.id,
      {
        getAuthenticatedUser: async () => userA,
        getSavedAddress,
      }
    );

    assert.strictEqual(response.status, 200);
    const body = (await response.json()) as { data: SavedAddress };
    assert.strictEqual(body.data.id, addressA.id);
  });

  it("returns 404 for address owned by another user", async () => {
    const response = await addressDetail.handleGetAddress(
      new Request("http://localhost/api/addresses/addr-b"),
      "addr-b",
      {
        getAuthenticatedUser: async () => userA,
        getSavedAddress: async () => null,
      }
    );

    assert.strictEqual(response.status, 404);
  });
});

describe("PATCH /api/addresses/{addressId}", () => {
  it("updates owned address", async () => {
    const getSavedAddress = async () => addressA;
    const updateSavedAddress = async (input: {
      userId: string;
      addressId: string;
      data: Partial<AddressInput>;
    }) => {
      assert.strictEqual(input.userId, userA.id);
      assert.strictEqual(input.addressId, addressA.id);
      return { ...addressA, label: input.data.label ?? addressA.label };
    };

    const response = await addressDetail.handleUpdateAddress(
      new Request("http://localhost/api/addresses/addr-a", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: "Toko Cabang" }),
      }),
      addressA.id,
      {
        getAuthenticatedUser: async () => userA,
        getSavedAddress,
        updateSavedAddress,
        validateAddressInput: () => ({ valid: true, errors: [] }),
      }
    );

    assert.strictEqual(response.status, 200);
    const body = (await response.json()) as { data: SavedAddress };
    assert.strictEqual(body.data.label, "Toko Cabang");
  });

  it("returns 404 when updating another user's address", async () => {
    const response = await addressDetail.handleUpdateAddress(
      new Request("http://localhost/api/addresses/addr-b", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: "X" }),
      }),
      "addr-b",
      {
        getAuthenticatedUser: async () => userA,
        getSavedAddress: async () => null,
        updateSavedAddress: async () => addressA,
        validateAddressInput: () => ({ valid: true, errors: [] }),
      }
    );

    assert.strictEqual(response.status, 404);
  });

  it("sanitizes address update database errors", async () => {
    const sentinel = "ADDRESS_UPDATE_PRISMA_SECRET_8d3c";
    const response = await addressDetail.handleUpdateAddress(
      new Request("http://localhost/api/addresses/addr-a", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: "Toko Cabang" }),
      }),
      addressA.id,
      {
        getAuthenticatedUser: async () => userA,
        getSavedAddress: async () => addressA,
        updateSavedAddress: async () => {
          throw new Error(sentinel);
        },
        validateAddressInput: () => ({ valid: true, errors: [] }),
      }
    );

    assert.strictEqual(response.status, 500);
    const body = (await response.json()) as {
      error: { code: string; message: string };
    };
    assert.strictEqual(body.error.code, "INTERNAL_ERROR");
    assert.strictEqual(body.error.message, "Gagal memperbarui alamat.");
    assert.ok(!JSON.stringify(body).includes(sentinel));
  });
});

describe("DELETE /api/addresses/{addressId}", () => {
  it("deletes owned address", async () => {
    const getSavedAddress = async () => addressA;
    const deleteSavedAddress = async (input: { userId: string; addressId: string }) => {
      assert.strictEqual(input.userId, userA.id);
      assert.strictEqual(input.addressId, addressA.id);
      return addressA;
    };

    const response = await addressDetail.handleDeleteAddress(
      new Request("http://localhost/api/addresses/addr-a", { method: "DELETE" }),
      addressA.id,
      {
        getAuthenticatedUser: async () => userA,
        getSavedAddress,
        deleteSavedAddress,
        isSavedAddressInActiveServerDraft: () => false,
      }
    );

    assert.strictEqual(response.status, 200);
  });

  it("returns 409 when address is in active server draft", async () => {
    const response = await addressDetail.handleDeleteAddress(
      new Request("http://localhost/api/addresses/addr-a", { method: "DELETE" }),
      addressA.id,
      {
        getAuthenticatedUser: async () => userA,
        getSavedAddress: async () => addressA,
        deleteSavedAddress: async () => addressA,
        isSavedAddressInActiveServerDraft: () => true,
      }
    );

    assert.strictEqual(response.status, 409);
  });

  it("returns 404 when deleting another user's address", async () => {
    const response = await addressDetail.handleDeleteAddress(
      new Request("http://localhost/api/addresses/addr-b", { method: "DELETE" }),
      "addr-b",
      {
        getAuthenticatedUser: async () => userA,
        getSavedAddress: async () => null,
        deleteSavedAddress: async () => addressA,
        isSavedAddressInActiveServerDraft: () => false,
      }
    );

    assert.strictEqual(response.status, 404);
  });

  it("sanitizes address delete database errors", async () => {
    const sentinel = "ADDRESS_DELETE_PRISMA_SECRET_1b6f";
    const response = await addressDetail.handleDeleteAddress(
      new Request("http://localhost/api/addresses/addr-a", { method: "DELETE" }),
      addressA.id,
      {
        getAuthenticatedUser: async () => userA,
        getSavedAddress: async () => addressA,
        deleteSavedAddress: async () => {
          throw new Error(sentinel);
        },
        isSavedAddressInActiveServerDraft: () => false,
      }
    );

    assert.strictEqual(response.status, 500);
    const body = (await response.json()) as {
      error: { code: string; message: string };
    };
    assert.strictEqual(body.error.code, "INTERNAL_ERROR");
    assert.strictEqual(body.error.message, "Gagal menghapus alamat.");
    assert.ok(!JSON.stringify(body).includes(sentinel));
  });
});

describe("GET /api/settings/vehicle-fuel", () => {
  it("returns settings scoped to authenticated user", async () => {
    const getVehicleFuelSettings = async (userId: string) => {
      assert.strictEqual(userId, userA.id);
      return settingsA;
    };

    const response = await vehicleFuel.handleGetVehicleFuelSettings(
      new Request("http://localhost/api/settings/vehicle-fuel"),
      {
        getAuthenticatedUser: async () => userA,
        getVehicleFuelSettings,
      }
    );

    assert.strictEqual(response.status, 200);
    const body = (await response.json()) as { data: VehicleFuelSettings };
    assert.strictEqual(body.data.fuelConsumptionKmPerLiter, 45);
  });

  it("returns 401 when not authenticated", async () => {
    const response = await vehicleFuel.handleGetVehicleFuelSettings(
      new Request("http://localhost/api/settings/vehicle-fuel"),
      {
        getAuthenticatedUser: async () => null,
        getVehicleFuelSettings: async () => settingsA,
      }
    );

    assert.strictEqual(response.status, 401);
  });
});

describe("PUT /api/settings/vehicle-fuel", () => {
  it("updates settings for authenticated user", async () => {
    const upsertVehicleFuelSettings = async (input: {
      userId: string;
      data: VehicleFuelSettings;
    }) => {
      assert.strictEqual(input.userId, userA.id);
      assert.strictEqual(input.data.fuelConsumptionKmPerLiter, 30);
      return input.data;
    };

    const response = await vehicleFuel.handlePutVehicleFuelSettings(
      new Request("http://localhost/api/settings/vehicle-fuel", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fuelConsumptionKmPerLiter: 30,
          fuelPricePerLiter: 12000,
          fuelType: "Pertamax",
        }),
      }),
      {
        getAuthenticatedUser: async () => userA,
        upsertVehicleFuelSettings,
        validateVehicleFuelSettings: () => ({ valid: true, errors: [] }),
      }
    );

    assert.strictEqual(response.status, 200);
    const body = (await response.json()) as { data: VehicleFuelSettings };
    assert.strictEqual(body.data.fuelType, "Pertamax");
  });

  it("returns 400 for invalid settings", async () => {
    const response = await vehicleFuel.handlePutVehicleFuelSettings(
      new Request("http://localhost/api/settings/vehicle-fuel", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fuelConsumptionKmPerLiter: -5 }),
      }),
      {
        getAuthenticatedUser: async () => userA,
        upsertVehicleFuelSettings: async () => settingsA,
        validateVehicleFuelSettings: () => ({
          valid: false,
          errors: [{ field: "fuelConsumptionKmPerLiter", message: "Tidak valid." }],
        }),
      }
    );

    assert.strictEqual(response.status, 400);
  });
});
