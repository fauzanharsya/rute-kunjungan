import assert from "node:assert";
import { describe, it } from "node:test";
import {
  createAccountCustomerAdapter,
  CustomerClientError,
} from "@/lib/customers/client";

const userId = "user-a";
const validCustomer = {
  id: "customer-a",
  userId,
  name: "Budi",
  address: "Jl B",
  phone: null,
  notes: null,
  latitude: -6.2,
  longitude: 106.8,
  createdAt: "2026-08-11T00:00:00.000Z",
  updatedAt: "2026-08-11T00:00:00.000Z",
};

describe("account customer client", () => {
  it("strictly rejects malformed and cross-owner successful payloads", async () => {
    const malformed = createAccountCustomerAdapter(
      userId,
      async () =>
        new Response(JSON.stringify({ data: [{ ...validCustomer, userId: "user-b" }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    );

    await assert.rejects(
      malformed.list(),
      (error: unknown) =>
        error instanceof CustomerClientError &&
        error.code === "INVALID_RESPONSE" &&
        error.status === 200,
    );
  });

  it("preserves controlled API errors without falling back to guest data", async () => {
    let calls = 0;
    const adapter = createAccountCustomerAdapter(userId, async () => {
      calls += 1;
      return new Response(
        JSON.stringify({
          error: {
            code: "UNAUTHORIZED",
            message: "Sesi berakhir.",
            details: [{ field: "session", message: "Tidak valid." }],
          },
        }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      );
    });

    await assert.rejects(adapter.list(), (error: unknown) => {
      assert.ok(error instanceof CustomerClientError);
      assert.strictEqual(error.code, "API_ERROR");
      assert.strictEqual(error.apiCode, "UNAUTHORIZED");
      assert.strictEqual(error.status, 401);
      assert.deepStrictEqual(error.details, [
        { field: "session", message: "Tidak valid." },
      ]);
      return true;
    });
    assert.strictEqual(calls, 1);
  });

  it("preserves network failures as controlled client errors", async () => {
    const networkError = new Error("offline");
    const adapter = createAccountCustomerAdapter(userId, async () => {
      throw networkError;
    });

    await assert.rejects(adapter.list(), (error: unknown) => {
      assert.ok(error instanceof CustomerClientError);
      assert.strictEqual(error.code, "NETWORK_ERROR");
      assert.strictEqual(error.message, "offline");
      assert.strictEqual(error.cause, networkError);
      return true;
    });
  });

  it("accepts a complete owned payload", async () => {
    const adapter = createAccountCustomerAdapter(
      userId,
      async () =>
        new Response(JSON.stringify({ data: [validCustomer] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    );
    assert.deepStrictEqual(await adapter.list(), [validCustomer]);
  });
});
