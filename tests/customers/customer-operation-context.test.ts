import assert from "node:assert";
import { describe, it } from "node:test";
import {
  CustomerStaleOperationError,
  resolveCustomerIdentity,
  runCustomerOperation,
  type CustomerOperationContext,
} from "@/lib/customers/operation-context";

describe("customer operation identity", () => {
  it("only resolves verified and fully initialized identities", () => {
    assert.strictEqual(
      resolveCustomerIdentity({
        mode: null,
        status: "loading",
        userId: null,
        profileId: null,
      }),
      null,
    );
    assert.strictEqual(
      resolveCustomerIdentity({
        mode: "account",
        status: "authenticated-initializing",
        userId: "user-a",
        profileId: null,
      }),
      null,
    );
    assert.strictEqual(
      resolveCustomerIdentity({
        mode: "account",
        status: "authenticated",
        userId: "user-a",
        profileId: "user-b",
      }),
      null,
    );
    assert.deepStrictEqual(
      resolveCustomerIdentity({
        mode: "account",
        status: "authenticated",
        userId: "user-a",
        profileId: "user-a",
      }),
      { mode: "account", userId: "user-a" },
    );
  });

  it("rejects stale ABA responses even when mode and user return", async () => {
    const original: CustomerOperationContext = {
      mode: "account",
      userId: "user-a",
      generation: 1,
    };
    let current: CustomerOperationContext | null = original;
    let resolveWork: ((value: string) => void) | undefined;
    const pending = runCustomerOperation(
      original,
      () => current,
      () =>
        new Promise<string>((resolve) => {
          resolveWork = resolve;
        }),
    );

    current = { mode: "guest", userId: null, generation: 2 };
    current = { mode: "account", userId: "user-a", generation: 3 };
    resolveWork?.("stale");

    await assert.rejects(
      pending,
      (error: unknown) => error instanceof CustomerStaleOperationError,
    );
  });

  it("blocks work before it starts when context is unresolved or stale", async () => {
    let called = false;
    await assert.rejects(
      runCustomerOperation(
        { mode: "account", userId: "user-a", generation: 1 },
        () => null,
        async () => {
          called = true;
          return "unexpected";
        },
      ),
      (error: unknown) => error instanceof CustomerStaleOperationError,
    );
    assert.strictEqual(called, false);
  });
});
