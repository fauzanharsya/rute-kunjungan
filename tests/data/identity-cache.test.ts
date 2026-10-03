import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, after, describe, it } from "node:test";
import {
  acknowledgeCacheMutation,
  beginCacheRead,
  clearGuestIdentityCache,
  commitCacheRead,
  getIdentityCacheOwner,
  getCacheMutationOwner,
  getCacheInvalidationRevision,
  getServerCacheSnapshot,
  invalidateHistoryCache,
  invalidateIdentityCache,
  isCacheOwnerCurrent,
  isCacheTicketCurrent,
  patchCachedList,
  readIdentityCache,
  setVerifiedAccountCacheOwner,
  shareCacheValue,
  subscribeIdentityCache,
  type CacheOwner,
} from "@/lib/data/identity-cache";
import { clearGuestEnvelope, readGuestEnvelope, writeGuestEnvelope } from "@/lib/guest/store";
import { createDefaultGuestEnvelope, GUEST_STORAGE_KEY } from "@/lib/guest/types";
import { runCustomerOperation, type CustomerOperationContext } from "@/lib/customers/operation-context";
import { createRouteHistoryOperationContext, runRouteHistoryOperation } from "@/lib/route-history/operation-context";
import { finalizeCommittedGuestImportLocally, importGuestEnvelope } from "@/lib/auth/import-guest-client";
import type { GuestImportResult } from "@/lib/auth/import-guest-contract";

const storage = new Map<string, string>();
let inaccessible = false;
const storageListeners: Array<(event: { key: string | null }) => void> = [];
const browser = {
  addEventListener: (type: string, listener: (event: { key: string | null }) => void) => {
    if (type === "storage") storageListeners.push(listener);
  },
};
const local = {
  getItem: (key: string) => {
    if (inaccessible) throw new Error("Storage unavailable");
    return storage.get(key) ?? null;
  },
  setItem: (key: string, value: string) => {
    if (inaccessible) throw new Error("Storage unavailable");
    storage.set(key, value);
  },
  removeItem: (key: string) => storage.delete(key),
};

beforeEach(() => {
  Object.defineProperty(globalThis, "window", { configurable: true, value: browser });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: local });
  inaccessible = false;
  clearGuestIdentityCache();
  setVerifiedAccountCacheOwner(null);
  storage.clear();
});
after(() => {
  Reflect.deleteProperty(globalThis, "window");
  Reflect.deleteProperty(globalThis, "localStorage");
});

function account(id = "a"): CacheOwner {
  setVerifiedAccountCacheOwner(id);
  return getIdentityCacheOwner("account", id)!;
}
function guest(): CacheOwner {
  writeGuestEnvelope({ ...createDefaultGuestEnvelope(), guestId: "fixed-guest" });
  return getIdentityCacheOwner("guest")!;
}
function seed<T>(owner: CacheOwner, resource: "customers" | "history" | `history:${string}`, value: T): T {
  return commitCacheRead(beginCacheRead(owner, resource), value);
}
function deferred<T>() {
  let resolve!: (result: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}
const imported: GuestImportResult = {
  guestId: "fixed-guest", fingerprint: "a".repeat(64), importedCustomers: 1,
  importedSavedAddresses: 0, importedHistoryEntries: 1, settingsOutcome: "imported",
  customerIdMap: { one: "new-one" }, importedAt: "2026-10-03T00:00:00.000Z", alreadyImported: false,
};

describe("browser identity cache", () => {
  it("bounds repeated preview snapshot validation to one read per synchronous burst without skipping later boundary checks", async (context) => {
    const owner = guest();
    for (let index = 0; index < 20; index++) seed(owner, `history:profile-${index}`, { routePlanId: `profile-${index}` });
    await Promise.resolve();
    const raw = storage.get(GUEST_STORAGE_KEY)!;
    const originalRead = local.getItem;
    const originalParse = JSON.parse;
    let reads = 0;
    let parses = 0;
    context.mock.method(local, "getItem", (key: string) => {
      if (key === GUEST_STORAGE_KEY) ++reads;
      return originalRead(key);
    });
    context.mock.method(JSON, "parse", (value: string) => {
      if (value === raw) ++parses;
      return originalParse(value) as unknown;
    });
    for (let pass = 0; pass < 4; pass++) {
      for (let index = 0; index < 20; index++) {
        assert.ok(readIdentityCache(owner, `history:profile-${index}`));
        getCacheInvalidationRevision(owner, `history:profile-${index}`);
      }
    }
    context.diagnostic(`20 detail IDs × 4 snapshot passes × 2 lookups: guest reads=${reads}, full envelope parses=${parses}`);
    assert.equal(reads, 1);
    assert.equal(parses, 0);
    await Promise.resolve();
    assert.ok(readIdentityCache(owner, "history:profile-0"));
    assert.equal(reads, 2);
    assert.equal(parses, 0);
    getIdentityCacheOwner("guest");
    assert.equal(reads, 3);
    assert.equal(parses, 0);
  });

  it("fresh request/commit gates reject externally replaced guest storage even inside a previously validated snapshot burst", () => {
    const owner = guest();
    const ticket = beginCacheRead(owner, "customers");
    assert.equal(readIdentityCache(owner, "customers"), null);
    storage.set(GUEST_STORAGE_KEY, JSON.stringify({ ...createDefaultGuestEnvelope(), guestId: "external-new-guest" }));
    commitCacheRead(ticket, [{ id: "old-result" }]);
    assert.equal(isCacheTicketCurrent(ticket), false);
    const current = getIdentityCacheOwner("guest")!;
    assert.notEqual(current, owner);
    assert.equal(readIdentityCache(current, "customers"), null);
  });

  it("isolates SSR reads/writes even after browser entries exist", () => {
    const owner = account();
    const data = seed(owner, "customers", [{ id: "one" }]);
    const ticket = beginCacheRead(owner, "customers");
    Reflect.deleteProperty(globalThis, "window");
    assert.equal(getIdentityCacheOwner("account", "a"), null);
    assert.equal(readIdentityCache(owner, "customers"), null);
    assert.equal(beginCacheRead(owner, "customers"), null);
    assert.equal(getServerCacheSnapshot(), null);
    commitCacheRead(ticket, [{ id: "server" }]);
    invalidateIdentityCache(owner, "customers", true);
    setVerifiedAccountCacheOwner("server");
    clearGuestIdentityCache();
    Object.defineProperty(globalThis, "window", { configurable: true, value: browser });
    assert.equal(getIdentityCacheOwner("account", "a"), owner);
    assert.equal(readIdentityCache(owner, "customers")?.data, data);
  });

  it("treats [] as a loaded warm hit and equal revalidation preserves snapshot/list references", () => {
    const owner = account();
    const data = seed(owner, "customers", []);
    const before = readIdentityCache(owner, "customers");
    assert.ok(before);
    assert.equal(commitCacheRead(beginCacheRead(owner, "customers"), []), data);
    assert.equal(readIdentityCache(owner, "customers"), before);
    assert.equal(before.dirty, false);
  });

  it("compares ALL nested fields, preserves unchanged rows, and handles optional field removal", () => {
    const owner = account();
    const rows = [
      { id: "one", phone: "123", notes: "note", geometry: { coordinates: [[1, 2], [3, 4]], type: "LineString" }, extra: { future: true } },
      { id: "two", phone: "456", notes: null, geometry: null },
    ];
    seed(owner, "customers", rows);
    assert.equal(seed(owner, "customers", structuredClone(rows)), rows);
    for (const change of [
      { ...rows[0], phone: "999" },
      { ...rows[0], notes: "changed" },
      { ...rows[0], geometry: { coordinates: [[1, 2], [3, 5]], type: "LineString" } },
      { ...rows[0], extra: { future: false } },
    ]) {
      seed(owner, "customers", rows);
      const next = seed(owner, "customers", [change, structuredClone(rows[1])]);
      assert.notEqual(next, rows);
      assert.notEqual(next[0], rows[0]);
      assert.equal(next[1], rows[1]);
    }
    const { notes: removed, ...withoutNotes } = rows[0]!;
    assert.equal(removed, "note");
    assert.notEqual(shareCacheValue(rows[0], withoutNotes), rows[0]);
    assert.equal(shareCacheValue({ a: 1, b: 2 }, { b: 2, a: 1 }).a, 1);
  });

  it("fails closed for unverified account, logout/expiry, A→B→A; same-owner token renewal does not purge", () => {
    assert.equal(getIdentityCacheOwner("account", "a"), null);
    const first = account();
    const rows = seed(first, "history", [{ routePlanId: "one" }]);
    const ticket = beginCacheRead(first, "history");
    setVerifiedAccountCacheOwner("a");
    assert.equal(getIdentityCacheOwner("account", "a"), first);
    assert.equal(readIdentityCache(first, "history")?.data, rows);
    assert.ok(isCacheTicketCurrent(ticket));
    account("b");
    assert.equal(readIdentityCache(first, "history"), null);
    assert.equal(isCacheTicketCurrent(ticket), false);
    const again = account();
    assert.notEqual(again.epoch, first.epoch);
    commitCacheRead(ticket, rows);
    assert.equal(readIdentityCache(again, "history"), null);
    setVerifiedAccountCacheOwner(null);
    assert.equal(isCacheOwnerCurrent(again), false);
  });

  it("never accepts a randomly generated read fallback guestId; rejects missing/reset/corrupt/error storage", () => {
    assert.ok(readGuestEnvelope().envelope.guestId);
    assert.equal(getIdentityCacheOwner("guest"), null);
    const owner = guest();
    const ticket = beginCacheRead(owner, "customers");
    seed(owner, "customers", [{ id: "one" }]);
    storage.delete(GUEST_STORAGE_KEY);
    assert.equal(getIdentityCacheOwner("guest"), null);
    assert.equal(readIdentityCache(owner, "customers"), null);
    const fresh = guest();
    assert.notEqual(fresh.epoch, owner.epoch);
    assert.equal(isCacheTicketCurrent(ticket), false);
    inaccessible = true;
    assert.equal(getIdentityCacheOwner("guest"), null);
    inaccessible = false;
    storage.set(GUEST_STORAGE_KEY, "broken-json");
    assert.equal(getIdentityCacheOwner("guest"), null);
    storage.set(GUEST_STORAGE_KEY, JSON.stringify({ guestId: "fixed-guest", version: 99, customers: [], history: [] }));
    assert.equal(getIdentityCacheOwner("guest"), null);
  });

  it("guest writes invalidate only changed resources, not draft/import metadata", () => {
    const owner = guest();
    const envelope = readGuestEnvelope().envelope;
    seed(owner, "customers", []);
    seed(owner, "history", []);
    const customerRead = beginCacheRead(owner, "customers");
    const historyRead = beginCacheRead(owner, "history");
    const detailRead = beginCacheRead(owner, "history:one");
    writeGuestEnvelope({ ...envelope, acknowledgedGuestNoticeAt: "now", importState: { ...envelope.importState, lastImportedUserId: "a" } });
    assert.ok(isCacheTicketCurrent(customerRead));
    assert.ok(isCacheTicketCurrent(historyRead));
    writeGuestEnvelope({ ...envelope, customers: [{ id: "one", name: "N", address: "A", latitude: 1, longitude: 2, createdAt: "now", updatedAt: "now" }] });
    assert.equal(isCacheTicketCurrent(customerRead), false);
    assert.ok(isCacheTicketCurrent(historyRead));
    assert.ok(isCacheTicketCurrent(detailRead));
    writeGuestEnvelope({ ...readGuestEnvelope().envelope, history: [{ routePlanId: "one", orderedStops: [], googleMapsSegments: [], estimate: { totalDistanceMeters: 0, totalDurationSeconds: 0, estimatedFuelLiters: 0, estimatedFuelCost: 0 }, createdAt: "now" }] });
    assert.equal(isCacheTicketCurrent(historyRead), false);
    assert.equal(isCacheTicketCurrent(detailRead), false);
  });

  it("clear and storage key/null events reset guest epoch; unrelated storage changes do not", () => {
    let owner = guest();
    let ticket = beginCacheRead(owner, "history");
    for (const listener of storageListeners) listener({ key: "other" });
    assert.ok(isCacheTicketCurrent(ticket));
    for (const key of [GUEST_STORAGE_KEY, null]) {
      for (const listener of storageListeners) listener({ key });
      assert.equal(isCacheTicketCurrent(ticket), false);
      const next = getIdentityCacheOwner("guest")!;
      assert.notEqual(next.epoch, owner.epoch);
      owner = next;
      ticket = beginCacheRead(owner, "history");
    }
    clearGuestEnvelope();
    guest();
    commitCacheRead(ticket, [{ id: "late" }]);
    assert.equal(isCacheTicketCurrent(ticket), false);
  });

  it("uses independent per-ID detail tickets, monotonic sequences/revisions, and eviction fences", () => {
    const owner = account();
    const rows = seed(owner, "history", [{ routePlanId: "one" }]);
    const customers = seed(owner, "customers", []);
    const first = beginCacheRead(owner, "history:one")!;
    const second = beginCacheRead(owner, "history:two")!;
    assert.ok(isCacheTicketCurrent(first));
    assert.ok(isCacheTicketCurrent(second));
    const latest = beginCacheRead(owner, "history:one")!;
    assert.ok(latest.sequence > first.sequence);
    assert.equal(isCacheTicketCurrent(first), false);
    invalidateIdentityCache(owner, "history:one", true);
    const afterDelete = beginCacheRead(owner, "history:one")!;
    assert.ok(afterDelete.revision > latest.revision);
    assert.equal(isCacheTicketCurrent(latest), false);
    for (let index = 0; index < 140; index++) beginCacheRead(owner, `history:bounded-${index}`);
    assert.equal(isCacheTicketCurrent(afterDelete), false);
    assert.equal(readIdentityCache(owner, "history")?.data, rows);
    assert.equal(readIdentityCache(owner, "customers")?.data, customers);
    const afterEviction = beginCacheRead(owner, "history:one")!;
    assert.ok(afterEviction.revision > afterDelete.revision);
  });

  it("detail invalidation revisions trigger previews even when list IDs/values are unchanged", () => {
    const owner = account();
    const result = seed(owner, "history:one", { routePlanId: "one", routeGeometry: { coordinates: [[1, 2]] } });
    assert.equal(getCacheInvalidationRevision(owner, "history:one"), 0);
    seed(owner, "history:one", structuredClone(result));
    assert.equal(getCacheInvalidationRevision(owner, "history:one"), 0);
    invalidateHistoryCache(owner);
    const revision = getCacheInvalidationRevision(owner, "history:one");
    assert.ok(revision > 0);
    seed(owner, "history:one", structuredClone(result));
    assert.equal(getCacheInvalidationRevision(owner, "history:one"), revision);
    assert.equal(readIdentityCache(owner, "history:one")?.data, result);
    invalidateHistoryCache(owner);
    assert.ok(getCacheInvalidationRevision(owner, "history:one") > revision);
  });

  it("direct guest history deletion evicts preview and patches an existing complete list", () => {
    const owner = guest();
    const entry = { routePlanId: "one", orderedStops: [], googleMapsSegments: [], estimate: { totalDistanceMeters: 0, totalDurationSeconds: 0, estimatedFuelLiters: 0, estimatedFuelCost: 0 }, createdAt: "now" };
    writeGuestEnvelope({ ...readGuestEnvelope().envelope, history: [entry] });
    seed(owner, "history", [{ routePlanId: "one" }]);
    seed(owner, "history:one", entry);
    const listRead = beginCacheRead(owner, "history");
    const detailRead = beginCacheRead(owner, "history:one");
    writeGuestEnvelope({ ...readGuestEnvelope().envelope, history: [] });
    commitCacheRead(listRead, [{ routePlanId: "one" }]);
    commitCacheRead(detailRead, entry);
    assert.deepEqual(readIdentityCache(owner, "history")?.data, []);
    assert.equal(readIdentityCache(owner, "history:one"), null);
  });

  it("guest history addition does not invalidate unchanged detail resources", () => {
    const owner = guest();
    const entry = { routePlanId: "one", orderedStops: [], googleMapsSegments: [], estimate: { totalDistanceMeters: 0, totalDurationSeconds: 0, estimatedFuelLiters: 0, estimatedFuelCost: 0 }, createdAt: "now" };
    writeGuestEnvelope({ ...readGuestEnvelope().envelope, history: [entry] });
    const detailRead = beginCacheRead(owner, "history:one");
    writeGuestEnvelope({ ...readGuestEnvelope().envelope, history: [entry, { ...entry, routePlanId: "two" }] });
    assert.ok(isCacheTicketCurrent(detailRead));
  });

  it("guest→account transition fences old guest work, including same persisted guestId", () => {
    const owner = guest();
    const ticket = beginCacheRead(owner, "customers");
    account();
    assert.equal(isCacheOwnerCurrent(owner), false);
    assert.equal(isCacheTicketCurrent(ticket), false);
    const next = getIdentityCacheOwner("guest")!;
    assert.notEqual(next.epoch, owner.epoch);
  });

  it("acknowledges customer mutation even after unmount before existing operation post-check", async () => {
    const owner = account();
    seed(owner, "customers", [{ id: "one" }, { id: "two" }]);
    const lateRead = beginCacheRead(owner, "customers");
    let context: CustomerOperationContext | null = { mode: "account", userId: "a", generation: 1 };
    const pending = deferred<{ id: string }>();
    const operation = runCustomerOperation(context, () => context, () => acknowledgeCacheMutation(owner, () => pending.promise,
      (deleted) => patchCachedList<{ id: string }>(owner, "customers", (rows) => rows.filter((row) => row.id !== deleted.id)),
      () => invalidateIdentityCache(owner, "customers")));
    context = null;
    pending.resolve({ id: "one" });
    await assert.rejects(operation, { name: "CustomerStaleOperationError" });
    assert.deepEqual(readIdentityCache(owner, "customers")?.data, [{ id: "two" }]);
    commitCacheRead(lateRead, [{ id: "one" }, { id: "two" }]);
    assert.deepEqual(readIdentityCache(owner, "customers")?.data, [{ id: "two" }]);
  });

  it("delete after unmount fences both list and detail so late preview cannot resurrect", async () => {
    const owner = account();
    seed(owner, "history", [{ routePlanId: "one" }]);
    seed(owner, "history:one", { routePlanId: "one", geometry: [1, 2] });
    const listRead = beginCacheRead(owner, "history");
    const detailRead = beginCacheRead(owner, "history:one");
    let context = createRouteHistoryOperationContext({ mode: "account", userId: "a" }, 1);
    const pending = deferred<void>();
    const operation = runRouteHistoryOperation(context, () => context, () => acknowledgeCacheMutation(owner, () => pending.promise, () => {
      patchCachedList<{ routePlanId: string }>(owner, "history", (rows) => rows.filter((row) => row.routePlanId !== "one"));
      invalidateIdentityCache(owner, "history:one", true);
    }, () => invalidateHistoryCache(owner)));
    context = createRouteHistoryOperationContext({ mode: null, userId: null }, 2);
    pending.resolve();
    await assert.rejects(operation, { name: "RouteHistoryStaleOperationError" });
    commitCacheRead(listRead, [{ routePlanId: "one" }]);
    commitCacheRead(detailRead, { routePlanId: "one" });
    assert.deepEqual(readIdentityCache(owner, "history")?.data, []);
    assert.equal(readIdentityCache(owner, "history:one"), null);
  });

  it("never promotes single create into full list; uncertain mutations dirty loaded data", async () => {
    const owner = account();
    patchCachedList(owner, "customers", () => [{ id: "created" }]);
    assert.equal(readIdentityCache(owner, "customers"), null);
    const data = seed(owner, "customers", [{ id: "one" }]);
    const lateRead = beginCacheRead(owner, "customers");
    await assert.rejects(acknowledgeCacheMutation(owner, async () => { throw new Error("Response lost"); }, () => assert.fail(), () => invalidateIdentityCache(owner, "customers")));
    assert.equal(readIdentityCache(owner, "customers")?.data, data);
    assert.equal(readIdentityCache(owner, "customers")?.dirty, true);
    assert.equal(isCacheTicketCurrent(lateRead), false);
  });

  it("mutations arriving after owner reset do not patch a new session", async () => {
    const owner = guest();
    seed(owner, "customers", [{ id: "old" }]);
    const pending = deferred<string>();
    const operation = acknowledgeCacheMutation(owner, () => pending.promise, () => assert.fail("Old epoch acknowledged"), () => assert.fail());
    clearGuestEnvelope();
    const next = guest();
    seed(next, "customers", [{ id: "new" }]);
    pending.resolve("committed");
    await operation;
    assert.deepEqual(readIdentityCache(next, "customers")?.data, [{ id: "new" }]);
  });

  it("uncertain SERVER mutations from an old A epoch dirty the new verified A without publishing old payload", async () => {
    const old = account();
    const pending = deferred<string>();
    const operation = acknowledgeCacheMutation(old, () => pending.promise.then(() => { throw new Error("Response lost"); }), () => assert.fail("Old payload published"), (currentOwner) => invalidateIdentityCache(currentOwner, "customers"));
    account("b");
    const current = account();
    const rows = seed(current, "customers", [{ id: "new-snapshot-before-commit" }]);
    const lateRead = beginCacheRead(current, "customers");
    pending.resolve("committed");
    await assert.rejects(operation, /Response lost/);
    assert.equal(readIdentityCache(current, "customers")?.data, rows);
    assert.equal(readIdentityCache(current, "customers")?.dirty, true);
    assert.equal(isCacheTicketCurrent(lateRead), false);
    assert.equal(getIdentityCacheOwner("account", "a"), current);
  });

  it("expired credentials of an old A epoch do not purge a newly verified A", async () => {
    const old = account();
    const pending = deferred<string>();
    const operation = acknowledgeCacheMutation(old, () => pending.promise.then(() => { throw Object.assign(new Error("Old credential rejected"), { status: 401 }); }), () => assert.fail(), (currentOwner) => invalidateIdentityCache(currentOwner, "history"));
    setVerifiedAccountCacheOwner(null);
    const current = account();
    seed(current, "history", []);
    pending.resolve("denied");
    await assert.rejects(operation, /Old credential/);
    assert.equal(getIdentityCacheOwner("account", "a"), current);
    assert.equal(readIdentityCache(current, "history")?.dirty, true);
  });

  it("optimize acknowledgment ownership resolves old A only to current verified A, never B/guest/SSR", () => {
    const old = account();
    const b = account("b");
    const bSnapshot = seed(b, "history", [{ routePlanId: "b" }]);
    invalidateHistoryCache(getCacheMutationOwner(old));
    assert.equal(readIdentityCache(b, "history")?.data, bSnapshot);
    assert.equal(readIdentityCache(b, "history")?.dirty, false);
    setVerifiedAccountCacheOwner(null);
    const guestOwner = guest();
    seed(guestOwner, "history", []);
    assert.equal(getCacheMutationOwner(old), null);
    const current = account();
    const rows = seed(current, "history", [{ routePlanId: "snapshot-before-commit" }]);
    const read = beginCacheRead(current, "history");
    const detailRead = beginCacheRead(current, "history:snapshot-before-commit");
    invalidateHistoryCache(getCacheMutationOwner(old));
    assert.equal(readIdentityCache(current, "history")?.data, rows);
    assert.equal(readIdentityCache(current, "history")?.dirty, true);
    assert.equal(isCacheTicketCurrent(read), false);
    assert.equal(isCacheTicketCurrent(detailRead), false);
    Reflect.deleteProperty(globalThis, "window");
    assert.equal(getCacheMutationOwner(old), null);
    Object.defineProperty(globalThis, "window", { configurable: true, value: browser });
  });

  it("supplemental source contract wires optimize success to the tested acknowledgment owner resolver", () => {
    const source = readFileSync(new URL("../../app/(main)/rute/konfirmasi/page.tsx", import.meta.url), "utf8");
    assert.match(source, /if \(identity\.mode === "account"\) invalidateHistoryCache\(getCacheMutationOwner\(historyOwner\)\)/);
  });

  it("validated import invalidates captured account before failed local finalize and fences late reads", async () => {
    const owner = account();
    seed(owner, "customers", [{ id: "old" }]);
    seed(owner, "history", []);
    const customerRead = beginCacheRead(owner, "customers");
    const historyRead = beginCacheRead(owner, "history");
    const detailRead = beginCacheRead(owner, "history:one");
    await importGuestEnvelope("a", createDefaultGuestEnvelope(), async () => Response.json({ data: imported }));
    assert.equal(isCacheTicketCurrent(customerRead), false);
    assert.equal(isCacheTicketCurrent(historyRead), false);
    assert.equal(isCacheTicketCurrent(detailRead), false);
    assert.equal(readIdentityCache(owner, "customers")?.dirty, true);
    assert.equal(finalizeCommittedGuestImportLocally("a", () => { throw new Error("Quota"); }), "local-record-unavailable");
    commitCacheRead(customerRead, [{ id: "resurrected" }]);
    assert.deepEqual(readIdentityCache(owner, "customers")?.data, [{ id: "old" }]);
  });

  it("import response for A does not invalidate B after identity transition", async () => {
    account();
    const pending = deferred<Response>();
    const operation = importGuestEnvelope("a", createDefaultGuestEnvelope(), () => pending.promise);
    const ownerB = account("b");
    const rows = seed(ownerB, "history", []);
    const snapshot = readIdentityCache(ownerB, "history");
    pending.resolve(Response.json({ data: imported }));
    await operation;
    assert.equal(readIdentityCache(ownerB, "history"), snapshot);
    assert.equal(readIdentityCache(ownerB, "history")?.data, rows);
  });

  it("authorization mutation failure evicts account; ordinary background failure leaves cached cards", async () => {
    const owner = account();
    const rows = seed(owner, "history", [{ routePlanId: "one" }]);
    const snapshot = readIdentityCache(owner, "history");
    await assert.rejects(Promise.reject(new Error("Offline")));
    assert.equal(readIdentityCache(owner, "history"), snapshot);
    assert.equal(readIdentityCache(owner, "history")?.data, rows);
    await assert.rejects(acknowledgeCacheMutation(owner, async () => { throw Object.assign(new Error("Forbidden"), { status: 403 }); }, () => assert.fail(), () => invalidateHistoryCache(owner)));
    assert.equal(getIdentityCacheOwner("account", "a"), null);
    assert.equal(readIdentityCache(owner, "history"), null);
  });

  it("notifies mounted consumers on mutation while retaining cached references for ordinary equal reads", () => {
    const owner = account();
    const rows = seed(owner, "customers", [{ id: "one" }]);
    let notifications = 0;
    const unsubscribe = subscribeIdentityCache(() => ++notifications);
    seed(owner, "customers", structuredClone(rows));
    assert.equal(notifications, 0);
    invalidateIdentityCache(owner, "customers");
    assert.equal(notifications, 1);
    unsubscribe();
  });
});
