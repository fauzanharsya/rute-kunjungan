import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createSavedAddressOperationContext,
  runSavedAddressOperation,
  SavedAddressStaleOperationError,
  type CurrentSavedAddressContext,
} from "@/lib/saved-addresses/operation-context";

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolvePromise: ((value: T) => void) | undefined;
  let rejectPromise: ((error: unknown) => void) | undefined;
  const promise = new Promise<T>((resolve, reject) => {
    resolvePromise = resolve;
    rejectPromise = reject;
  });

  return {
    promise,
    resolve: (value) => resolvePromise?.(value),
    reject: (error) => rejectPromise?.(error),
  };
}

describe("saved address operation context", () => {
  it("resolves while mode and generation remain identical", async () => {
    const current: CurrentSavedAddressContext = {
      mode: "account",
      generation: 1,
    };
    const operation = createSavedAddressOperationContext("account", 1);

    assert.equal(
      await runSavedAddressOperation(operation, () => current, async () => 42),
      42,
    );
  });

  it("rejects an ABA refresh response from an older account generation", async () => {
    let current: CurrentSavedAddressContext = {
      mode: "account",
      generation: 1,
    };
    const deferred = createDeferred<string[]>();
    const operation = createSavedAddressOperationContext("account", 1);
    const refresh = runSavedAddressOperation(
      operation,
      () => current,
      () => deferred.promise,
    );

    current = { mode: "guest", generation: 2 };
    current = { mode: "account", generation: 3 };
    deferred.resolve(["stale-account-address"]);

    await assert.rejects(
      () => refresh,
      (error: unknown) =>
        error instanceof SavedAddressStaleOperationError &&
        error.code === "STALE_OPERATION",
    );
  });

  it("rejects a persisted mutation when its context becomes stale", async () => {
    let current: CurrentSavedAddressContext = {
      mode: "guest",
      generation: 5,
    };
    let persisted = false;
    const deferred = createDeferred<string>();
    const operation = createSavedAddressOperationContext("guest", 5);
    const mutation = runSavedAddressOperation(
      operation,
      () => current,
      async () => {
        const value = await deferred.promise;
        persisted = true;
        return value;
      },
    );

    current = { mode: "account", generation: 6 };
    deferred.resolve("saved");

    await assert.rejects(
      () => mutation,
      (error: unknown) => error instanceof SavedAddressStaleOperationError,
    );
    assert.equal(persisted, true);
  });

  it("turns an old operation failure into a stale-operation error", async () => {
    let current: CurrentSavedAddressContext = {
      mode: "account",
      generation: 8,
    };
    const deferred = createDeferred<string>();
    const operation = createSavedAddressOperationContext("account", 8);
    const request = runSavedAddressOperation(
      operation,
      () => current,
      () => deferred.promise,
    );

    current = { mode: null, generation: 9 };
    deferred.reject(new Error("old network failure"));

    await assert.rejects(
      () => request,
      (error: unknown) => error instanceof SavedAddressStaleOperationError,
    );
  });

  it("rejects immediately when an old callback starts after transition", async () => {
    const current: CurrentSavedAddressContext = {
      mode: "guest",
      generation: 11,
    };
    const operation = createSavedAddressOperationContext("account", 10);
    let invoked = false;

    await assert.rejects(
      () =>
        runSavedAddressOperation(operation, () => current, async () => {
          invoked = true;
          return "unexpected";
        }),
      (error: unknown) => error instanceof SavedAddressStaleOperationError,
    );
    assert.equal(invoked, false);
  });
});
