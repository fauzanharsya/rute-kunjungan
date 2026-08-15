import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createRouteHistoryOperationContext,
  createRouteHistoryReadinessEpoch,
  deriveRouteHistoryIdentity,
  getRouteHistoryIdentityKey,
  isRouteHistoryOperationContextCurrent,
  isRouteHistoryReadinessPublished,
  isRouteHistoryRequestCurrent,
  RouteHistoryStaleOperationError,
  runRouteHistoryOperation,
} from "@/lib/route-history/operation-context";

function deferred<T>(): {
  promise: Promise<T>;
  resolve: (value: T) => void;
} {
  let resolvePromise: ((value: T) => void) | undefined;
  const promise = new Promise<T>((resolve) => {
    resolvePromise = resolve;
  });
  return {
    promise,
    resolve: (value) => resolvePromise?.(value),
  };
}

describe("route history identity and operation ordering", () => {
  function epochFor(status: string, user: { id?: string } | null) {
    const identity = deriveRouteHistoryIdentity(status, user);
    return {
      identity,
      epoch: createRouteHistoryReadinessEpoch(getRouteHistoryIdentityKey(identity)),
    };
  }

  it("requires authenticated status and a verified user id for account mode", () => {
    assert.deepEqual(deriveRouteHistoryIdentity("authenticated", { id: "user-a" }), {
      mode: "account",
      userId: "user-a",
    });
    assert.deepEqual(deriveRouteHistoryIdentity("authenticated", null), {
      mode: null,
      userId: null,
    });
    assert.deepEqual(deriveRouteHistoryIdentity("anonymous", { id: "stale-user" }), {
      mode: "guest",
      userId: null,
    });
  });

  it("accepts only the latest list and detail request completion", () => {
    const context = createRouteHistoryOperationContext({ mode: "account", userId: "user-a" }, 1);
    const firstList = { context, sequence: 1 };
    const latestList = { context, sequence: 2 };
    const firstDetail = { context, sequence: 4 };
    const latestDetail = { context, sequence: 5 };

    assert.equal(isRouteHistoryRequestCurrent(firstList, context, 2), false);
    assert.equal(isRouteHistoryRequestCurrent(latestList, context, 2), true);
    assert.equal(isRouteHistoryRequestCurrent(firstDetail, context, 5), false);
    assert.equal(isRouteHistoryRequestCurrent(latestDetail, context, 5), true);
  });

  it("ignores a stale delete completion after the ownership context changes", async () => {
    let current = createRouteHistoryOperationContext({ mode: "account", userId: "user-a" }, 1);
    const started = current;
    const completion = deferred<void>();
    const operation = runRouteHistoryOperation(started, () => current, () => completion.promise);
    current = createRouteHistoryOperationContext({ mode: "guest", userId: null }, 2);
    completion.resolve();

    await assert.rejects(operation, RouteHistoryStaleOperationError);
    assert.equal(isRouteHistoryOperationContextCurrent(started, current), false);
  });

  it("ignores an older same-route delete completion in the same context", () => {
    const context = createRouteHistoryOperationContext({ mode: "account", userId: "user-a" }, 2);
    const staleDelete = { context, sequence: 1 };
    const latestDelete = { context, sequence: 2 };

    assert.equal(isRouteHistoryRequestCurrent(staleDelete, context, 2), false);
    assert.equal(isRouteHistoryRequestCurrent(latestDelete, context, 2), true);
  });

  it("guards account to guest to same-account ABA transitions by generation", async () => {
    let current = createRouteHistoryOperationContext({ mode: "account", userId: "user-a" }, 7);
    const firstAccount = current;
    const completion = deferred<string>();
    const operation = runRouteHistoryOperation(firstAccount, () => current, () => completion.promise);
    current = createRouteHistoryOperationContext({ mode: "guest", userId: null }, 8);
    current = createRouteHistoryOperationContext({ mode: "account", userId: "user-a" }, 9);
    completion.resolve("stale account result");

    await assert.rejects(operation, RouteHistoryStaleOperationError);
    assert.equal(firstAccount.mode, current.mode);
    assert.equal(firstAccount.userId, current.userId);
    assert.equal(isRouteHistoryOperationContextCurrent(firstAccount, current), false);
  });

  it("guards account identity replacement without guest fallback", async () => {
    let current = createRouteHistoryOperationContext({ mode: "account", userId: "user-a" }, 3);
    const started = current;
    const completion = deferred<string>();
    const operation = runRouteHistoryOperation(started, () => current, () => completion.promise);
    current = createRouteHistoryOperationContext({ mode: "account", userId: "user-b" }, 4);
    completion.resolve("user-a data");

    await assert.rejects(operation, RouteHistoryStaleOperationError);
  });

  it("does not publish guest mode or permit direct detail work before its reset", () => {
    const pending = epochFor("loading", null);
    const guest = epochFor("anonymous", null);
    let published = pending.epoch;
    let detailLaunches = 0;

    if (isRouteHistoryReadinessPublished(guest.epoch, published) && guest.identity.mode !== null) {
      detailLaunches += 1;
    }

    assert.equal(isRouteHistoryReadinessPublished(guest.epoch, published), false);
    assert.equal(detailLaunches, 0);
    published = guest.epoch;
    assert.equal(isRouteHistoryReadinessPublished(guest.epoch, published), true);
    assert.equal(guest.identity.mode, "guest");
  });

  it("does not publish account mode or permit direct detail work before its reset", () => {
    const pending = epochFor("loading", null);
    const account = epochFor("authenticated", { id: "user-a" });
    let published = pending.epoch;
    let detailLaunches = 0;

    if (isRouteHistoryReadinessPublished(account.epoch, published) && account.identity.mode !== null) {
      detailLaunches += 1;
    }

    assert.equal(isRouteHistoryReadinessPublished(account.epoch, published), false);
    assert.equal(detailLaunches, 0);
    published = account.epoch;
    assert.equal(isRouteHistoryReadinessPublished(account.epoch, published), true);
    assert.deepEqual(account.identity, { mode: "account", userId: "user-a" });
  });

  it("requires publication of the exact epoch across an ABA identity transition", () => {
    const firstAccount = epochFor("authenticated", { id: "user-a" });
    const guest = epochFor("anonymous", null);
    const secondAccount = epochFor("authenticated", { id: "user-a" });

    assert.equal(isRouteHistoryReadinessPublished(firstAccount.epoch, firstAccount.epoch), true);
    assert.equal(isRouteHistoryReadinessPublished(guest.epoch, firstAccount.epoch), false);
    assert.equal(isRouteHistoryReadinessPublished(secondAccount.epoch, firstAccount.epoch), false);
    assert.equal(firstAccount.epoch.identityKey, secondAccount.epoch.identityKey);
    assert.equal(isRouteHistoryReadinessPublished(secondAccount.epoch, secondAccount.epoch), true);
  });

  it("publishes readiness by epoch identity rather than by an equal identity key", () => {
    const current = createRouteHistoryReadinessEpoch("guest:");
    const equalButUnpublished = createRouteHistoryReadinessEpoch("guest:");

    assert.equal(isRouteHistoryReadinessPublished(current, null), false);
    assert.equal(isRouteHistoryReadinessPublished(current, equalButUnpublished), false);
    assert.equal(isRouteHistoryReadinessPublished(current, current), true);
  });
});
