import assert from "node:assert";
import { before, describe, it } from "node:test";
import type { CustomerInput } from "@/lib/db/customers";
import type { Customer } from "@/types/domain";

interface HandlerCollection {
  handleGetCustomers: (
    request: Request,
    deps: {
      getAuthenticatedUser: () => Promise<{ id: string } | null>;
      listCustomers: (userId: string, search?: string) => Promise<Customer[]>;
    }
  ) => Promise<Response>;
  handleCreateCustomer: (
    request: Request,
    deps: {
      getAuthenticatedUser: () => Promise<{ id: string } | null>;
    createCustomer: (input: {
      userId: string;
      data: CustomerInput;
    }) => Promise<Customer>;
    validateCustomerInput: (input: unknown) => {
        valid: boolean;
        errors: Array<{ field: string; message: string }>;
      };
      isCustomerInActiveServerDraft: (customerId: string) => boolean;
    }
  ) => Promise<Response>;
}

interface HandlerDetail {
  handleGetCustomer: (
    request: Request,
    customerId: string,
    deps: {
      getAuthenticatedUser: () => Promise<{ id: string } | null>;
      getCustomer: (input: {
        userId: string;
        customerId: string;
      }) => Promise<Customer | null>;
    }
  ) => Promise<Response>;
  handleUpdateCustomer: (
    request: Request,
    customerId: string,
    deps: {
      getAuthenticatedUser: () => Promise<{ id: string } | null>;
      getCustomer: (input: {
        userId: string;
        customerId: string;
      }) => Promise<Customer | null>;
      updateCustomer: (input: {
        userId: string;
        customerId: string;
        data: Partial<CustomerInput>;
      }) => Promise<Customer>;
      validateCustomerInput: (input: unknown) => {
        valid: boolean;
        errors: Array<{ field: string; message: string }>;
      };
    }
  ) => Promise<Response>;
  handleDeleteCustomer: (
    request: Request,
    customerId: string,
    deps: {
      getAuthenticatedUser: () => Promise<{ id: string } | null>;
      getCustomer: (input: {
        userId: string;
        customerId: string;
      }) => Promise<Customer | null>;
      deleteCustomer: (input: {
        userId: string;
        customerId: string;
      }) => Promise<Customer>;
      isCustomerInActiveServerDraft: (customerId: string) => boolean;
    }
  ) => Promise<Response>;
}

let collectionHandlers: HandlerCollection;
let detailHandlers: HandlerDetail;

function setupEnvironment(): void {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
  process.env.DATABASE_URL = "postgresql://localhost";
  process.env.DIRECT_URL = "postgresql://localhost";
  process.env.OSRM_BASE_URL = "http://localhost:5000";
  process.env.NOMINATIM_BASE_URL = "http://localhost:8080";
}

const userA = { id: "user-a" };

const customerA: Customer = {
  id: "cust-a",
  userId: userA.id,
  name: "Budi",
  address: "Jl. Mawar",
  phone: "08123456789",
  notes: null,
  latitude: -6.2,
  longitude: 106.8,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

before(async () => {
  setupEnvironment();
  const collectionModule = await import("../../app/api/customers/route");
  const detailModule = await import("../../app/api/customers/[customerId]/route");

  collectionHandlers = {
    handleGetCustomers: collectionModule.handleGetCustomers,
    handleCreateCustomer: collectionModule.handleCreateCustomer,
  };

  detailHandlers = {
    handleGetCustomer: detailModule.handleGetCustomer,
    handleUpdateCustomer: detailModule.handleUpdateCustomer,
    handleDeleteCustomer: detailModule.handleDeleteCustomer,
  };
});

describe("GET /api/customers", () => {
  it("returns customers scoped to authenticated user", async () => {
    const listCustomers = async (userId: string) => {
      assert.strictEqual(userId, userA.id);
      return [customerA];
    };

    const response = await collectionHandlers.handleGetCustomers(new Request("http://localhost/api/customers"), {
      getAuthenticatedUser: async () => userA,
      listCustomers,
    });

    assert.strictEqual(response.status, 200);
    const body = (await response.json()) as { data: Customer[] };
    assert.strictEqual(body.data.length, 1);
    assert.strictEqual(body.data[0]?.id, customerA.id);
  });

  it("returns 401 when not authenticated", async () => {
    const response = await collectionHandlers.handleGetCustomers(new Request("http://localhost/api/customers"), {
      getAuthenticatedUser: async () => null,
      listCustomers: async () => [],
    });

    assert.strictEqual(response.status, 401);
  });

  it("passes search parameter to list function", async () => {
    let capturedSearch: string | undefined;
    const listCustomers = async (_userId: string, search?: string) => {
      capturedSearch = search;
      return [];
    };

    const response = await collectionHandlers.handleGetCustomers(
      new Request("http://localhost/api/customers?search=budi"),
      {
        getAuthenticatedUser: async () => userA,
        listCustomers,
      }
    );

    assert.strictEqual(response.status, 200);
    assert.strictEqual(capturedSearch, "budi");
  });
});

describe("POST /api/customers", () => {
  it("creates a customer for authenticated user", async () => {
    const input = {
      name: "Andi",
      address: "Jl. Melati",
      latitude: -6.21,
      longitude: 106.81,
    };

    const createCustomer = async ({ userId, data }: { userId: string; data: unknown }) => {
      assert.strictEqual(userId, userA.id);
      const parsed = data as typeof input;
      return {
        id: "cust-new",
        userId,
        name: parsed.name,
        address: parsed.address,
        phone: null,
        notes: null,
        latitude: parsed.latitude,
        longitude: parsed.longitude,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      };
    };

    const request = new Request("http://localhost/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });

    const response = await collectionHandlers.handleCreateCustomer(request, {
      getAuthenticatedUser: async () => userA,
      createCustomer,
      validateCustomerInput: (_input: unknown) => { void _input; return { valid: true, errors: [] }; },
      isCustomerInActiveServerDraft: () => false,
    });

    assert.strictEqual(response.status, 201);
    const body = (await response.json()) as { data: Customer };
    assert.strictEqual(body.data.name, "Andi");
  });

  it("returns 400 for invalid input", async () => {
    const request = new Request("http://localhost/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "" }),
    });

    const response = await collectionHandlers.handleCreateCustomer(request, {
      getAuthenticatedUser: async () => userA,
      createCustomer: async () => customerA,
      validateCustomerInput: () => ({
        valid: false,
        errors: [{ field: "name", message: "Nama wajib diisi." }],
      }),
      isCustomerInActiveServerDraft: () => false,
    });

    assert.strictEqual(response.status, 400);
  });
});

describe("GET /api/customers/{customerId}", () => {
  it("returns owned customer", async () => {
    const getCustomer = async ({ userId, customerId }: { userId: string; customerId: string }) => {
      assert.strictEqual(userId, userA.id);
      assert.strictEqual(customerId, customerA.id);
      return customerA;
    };

    const response = await detailHandlers.handleGetCustomer(
      new Request("http://localhost/api/customers/cust-a"),
      customerA.id,
      {
        getAuthenticatedUser: async () => userA,
        getCustomer,
      }
    );

    assert.strictEqual(response.status, 200);
    const body = (await response.json()) as { data: Customer };
    assert.strictEqual(body.data.id, customerA.id);
  });

  it("returns 404 for customer owned by another user", async () => {
    const getCustomer = async ({ userId }: { userId: string; customerId: string }) => {
      assert.strictEqual(userId, userA.id);
      return null;
    };

    const response = await detailHandlers.handleGetCustomer(
      new Request("http://localhost/api/customers/cust-b"),
      "cust-b",
      {
        getAuthenticatedUser: async () => userA,
        getCustomer,
      }
    );

    assert.strictEqual(response.status, 404);
  });
});

describe("PATCH /api/customers/{customerId}", () => {
  it("updates owned customer", async () => {
    const getCustomer = async () => customerA;
    const updateCustomer = async (input: { userId: string; customerId: string; data: unknown }) => {
      assert.strictEqual(input.userId, userA.id);
      assert.strictEqual(input.customerId, customerA.id);
      return { ...customerA, name: "Budi Updated" };
    };

    const request = new Request("http://localhost/api/customers/cust-a", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Budi Updated" }),
    });

    const response = await detailHandlers.handleUpdateCustomer(request, customerA.id, {
      getAuthenticatedUser: async () => userA,
      getCustomer,
      updateCustomer,
      validateCustomerInput: () => ({ valid: true, errors: [] }),
    });

    assert.strictEqual(response.status, 200);
    const body = (await response.json()) as { data: Customer };
    assert.strictEqual(body.data.name, "Budi Updated");
  });

  it("returns 404 when updating another user's customer", async () => {
    const response = await detailHandlers.handleUpdateCustomer(
      new Request("http://localhost/api/customers/cust-b", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "X" }),
      }),
      "cust-b",
      {
        getAuthenticatedUser: async () => userA,
        getCustomer: async () => null,
        updateCustomer: async () => customerA,
        validateCustomerInput: () => ({ valid: true, errors: [] }),
      }
    );

    assert.strictEqual(response.status, 404);
  });
});

describe("DELETE /api/customers/{customerId}", () => {
  it("deletes owned customer", async () => {
    const getCustomer = async () => customerA;
    const deleteCustomer = async (input: { userId: string; customerId: string }) => {
      assert.strictEqual(input.userId, userA.id);
      assert.strictEqual(input.customerId, customerA.id);
      return customerA;
    };

    const response = await detailHandlers.handleDeleteCustomer(
      new Request("http://localhost/api/customers/cust-a", { method: "DELETE" }),
      customerA.id,
      {
        getAuthenticatedUser: async () => userA,
        getCustomer,
        deleteCustomer,
        isCustomerInActiveServerDraft: () => false,
      }
    );

    assert.strictEqual(response.status, 200);
  });

  it("returns 409 when customer is in active server draft", async () => {
    const response = await detailHandlers.handleDeleteCustomer(
      new Request("http://localhost/api/customers/cust-a", { method: "DELETE" }),
      customerA.id,
      {
        getAuthenticatedUser: async () => userA,
        getCustomer: async () => customerA,
        deleteCustomer: async () => customerA,
        isCustomerInActiveServerDraft: () => true,
      }
    );

    assert.strictEqual(response.status, 409);
  });

  it("returns 404 when deleting another user's customer", async () => {
    const response = await detailHandlers.handleDeleteCustomer(
      new Request("http://localhost/api/customers/cust-b", { method: "DELETE" }),
      "cust-b",
      {
        getAuthenticatedUser: async () => userA,
        getCustomer: async () => null,
        deleteCustomer: async () => customerA,
        isCustomerInActiveServerDraft: () => false,
      }
    );

    assert.strictEqual(response.status, 404);
  });
});
