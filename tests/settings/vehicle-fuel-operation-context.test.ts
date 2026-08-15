import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  getVehicleFuelSettingsIdentityKey,
  isLatestVehicleFuelSettingsRequest,
  nextVehicleFuelSettingsRequestSequence,
  resolveVehicleFuelSettingsIdentity,
  runVehicleFuelSettingsOperation,
  VehicleFuelSettingsStaleOperationError,
  type VehicleFuelSettingsOperationContext,
} from "@/lib/settings/operation-context";

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolvePromise: ((value: T) => void) | undefined;
  const promise = new Promise<T>((resolve) => {
    resolvePromise = resolve;
  });
  return {
    promise,
    resolve: (value) => resolvePromise?.(value),
  };
}

describe("vehicle fuel settings identity", () => {
  it("derives mode only from verified terminal auth context", () => {
    assert.deepEqual(
      resolveVehicleFuelSettingsIdentity("authenticated", "account-a"),
      { mode: "account", userId: "account-a" },
    );
    assert.deepEqual(resolveVehicleFuelSettingsIdentity("anonymous", null), {
      mode: "guest",
      userId: null,
    });
    assert.equal(
      resolveVehicleFuelSettingsIdentity("authenticated-initializing", "account-a"),
      null,
    );
    assert.equal(resolveVehicleFuelSettingsIdentity("authenticated", null), null);
    assert.equal(resolveVehicleFuelSettingsIdentity("expired", null), null);
  });

  it("keeps account identities distinct", () => {
    assert.notEqual(
      getVehicleFuelSettingsIdentityKey({ mode: "account", userId: "account-a" }),
      getVehicleFuelSettingsIdentityKey({ mode: "account", userId: "account-b" }),
    );
  });
});

describe("vehicle fuel settings stale completion guards", () => {
  it("rejects account to guest to same-account ABA list completion", async () => {
    let current: VehicleFuelSettingsOperationContext = {
      identity: { mode: "account", userId: "account-a" },
      generation: 1,
    };
    const started = current;
    const deferred = createDeferred<string>();
    const request = runVehicleFuelSettingsOperation(
      started,
      () => current,
      () => deferred.promise,
    );

    current = {
      identity: { mode: "guest", userId: null },
      generation: 2,
    };
    current = {
      identity: { mode: "account", userId: "account-a" },
      generation: 3,
    };
    deferred.resolve("old account settings");

    await assert.rejects(
      () => request,
      (error: unknown) =>
        error instanceof VehicleFuelSettingsStaleOperationError,
    );
  });

  it("rejects a mutation completion after account changes to guest", async () => {
    let current: VehicleFuelSettingsOperationContext = {
      identity: { mode: "account", userId: "account-a" },
      generation: 7,
    };
    const deferred = createDeferred<string>();
    const mutation = runVehicleFuelSettingsOperation(
      current,
      () => current,
      () => deferred.promise,
    );

    current = {
      identity: { mode: "guest", userId: null },
      generation: 8,
    };
    deferred.resolve("persisted account mutation");

    await assert.rejects(
      () => mutation,
      (error: unknown) =>
        error instanceof VehicleFuelSettingsStaleOperationError,
    );
  });

  it("prevents older same-generation list completion from winning", () => {
    let sequence = 0;
    const first = (sequence = nextVehicleFuelSettingsRequestSequence(sequence));
    const second = (sequence = nextVehicleFuelSettingsRequestSequence(sequence));

    assert.equal(isLatestVehicleFuelSettingsRequest(first, sequence), false);
    assert.equal(isLatestVehicleFuelSettingsRequest(second, sequence), true);
  });

  it("invalidates an older mutation sequence when a newer mutation starts", () => {
    let sequence = 4;
    const older = (sequence = nextVehicleFuelSettingsRequestSequence(sequence));
    const newer = (sequence = nextVehicleFuelSettingsRequestSequence(sequence));

    assert.equal(isLatestVehicleFuelSettingsRequest(older, sequence), false);
    assert.equal(isLatestVehicleFuelSettingsRequest(newer, sequence), true);
  });
});
