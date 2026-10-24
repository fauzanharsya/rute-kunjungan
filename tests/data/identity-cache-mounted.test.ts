import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it, mock } from "node:test";
import * as React from "react";
import { flushSync } from "react-dom";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { AuthSessionProvider, useAuthSession, type AuthSessionContextValue } from "@/components/auth/AuthSessionProvider";
import { AuthUiCoordinator } from "@/components/auth/AuthUiCoordinator";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { createSupabaseBrowserClient } from "@/lib/auth/client";
import { useCustomers, type UseCustomersResult } from "@/hooks/use-customers";
import type { UseRouteHistoryReturn } from "@/hooks/use-route-history";
import { useHistoryDetailPreviews, type HistoryDetailPreviews } from "@/components/history/use-history-detail-previews";
import { importGuestEnvelope } from "@/lib/auth/import-guest-client";
import { clearGuestIdentityCache, getIdentityCacheOwner, invalidateHistoryCache, invalidateIdentityCache, readIdentityCache, setVerifiedAccountCacheOwner } from "@/lib/data/identity-cache";
import { createDefaultGuestEnvelope } from "@/lib/guest/types";
import { GUEST_STORAGE_KEY } from "@/lib/guest/types";
import { saveRouteResultSnapshot, ROUTE_RESULT_SNAPSHOT_KEY } from "@/lib/routes/optimize-consumer";
import { ROUTE_RESULT_RETURN_SNAPSHOT_KEY } from "@/lib/routes/route-result-return";
import type { OptimizedRouteResult } from "@/types/domain";
import { writeGuestEnvelope, writeGuestMode, readGuestEnvelope } from "@/lib/guest/store";
import { createRouteResult, createRouteSummary } from "../history/route-history-test-fixtures";
import { installMountedReactHost } from "./mounted-react-host";

const date = "2026-10-03T00:00:00.000Z";
function user(id: string): User {
  return { id, aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: date };
}
function session(value: User): Session {
  return { user: value, access_token: "fixture-access", refresh_token: "fixture-refresh", expires_in: 3600, token_type: "bearer" };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}
const imported = {
  guestId: "fixture-guest", fingerprint: "a".repeat(64), importedCustomers: 1,
  importedSavedAddresses: 0, importedHistoryEntries: 1, settingsOutcome: "imported",
  customerIdMap: { one: "new-one" }, importedAt: date, alreadyImported: false,
};
const customer = { id: "one", userId: "a", name: "Imported customer", address: "Address", phone: "123", notes: "complete", latitude: 1, longitude: 2, createdAt: date, updatedAt: date };
const values = new Map<string, string>();
const storage: Storage = {
  get length() { return values.size; },
  clear: () => values.clear(),
  getItem: (key) => values.get(key) ?? null,
  key: (index) => [...values.keys()][index] ?? null,
  removeItem: (key) => { values.delete(key); },
  setItem: (key, value) => { values.set(key, value); },
};
let host: ReturnType<typeof installMountedReactHost>;
let currentUser: User | null;
let currentSession: Session | null;
let authListener: ((event: AuthChangeEvent, session: Session | null) => void) | null;
let auth: AuthSessionContextValue;
let customers: UseCustomersResult;
let history: UseRouteHistoryReturn;
let previewUi: HistoryDetailPreviews;
let fetchHandler: typeof fetch;
let verificationCalls = 0;
let storageProbeWrites = 0;
let importPrompt: { open: boolean; onImport: () => void };
const originalFetch = globalThis.fetch;
let client: ReturnType<typeof createSupabaseBrowserClient>;
let useRouteHistory: typeof import("@/hooks/use-route-history").useRouteHistory;
let HasilPage: typeof import("@/app/(main)/rute/hasil/page").default;
let resultUi: OptimizedRouteResult | null;
let resultErrorTitle: string;
let editVehicle: (() => void) | undefined;
let guestWrites = 0;
const resultStorageValues = new Map<string, string>();
const resultStorage: Storage = {
  get length() { return resultStorageValues.size; },
  clear: () => resultStorageValues.clear(),
  getItem: (key) => resultStorageValues.get(key) ?? null,
  key: (index) => [...resultStorageValues.keys()][index] ?? null,
  removeItem: (key) => { resultStorageValues.delete(key); },
  setItem: (key, value) => { resultStorageValues.set(key, value); },
};
const fetchFixture: typeof fetch = async (input, init) => {
  if (String(input) === "/api/profile") return Response.json({ data: { id: currentUser!.id, fullName: "Fixture", email: "fixture@example.test", createdAt: date, updatedAt: date } });
  return fetchHandler(input, init);
};

function CustomerProbe() {
  const value = useCustomers();
  const authValue = useAuthSession();
  React.useLayoutEffect(() => { customers = value; auth = authValue; });
  return React.createElement("output", null, value.customers.map((entry) => entry.name).join("|"));
}
function HistoryProbe() {
  const value = useRouteHistory();
  const authValue = useAuthSession();
  React.useLayoutEffect(() => { history = value; auth = authValue; });
  return React.createElement("output", null, value.history.map((entry) => entry.startLabel).join("|"));
}
function PreviewProbe() {
  const value = useRouteHistory();
  const authValue = useAuthSession();
  const previews = useHistoryDetailPreviews(value.history, `${value.mode ?? "pending"}:${value.userId ?? ""}`, value.getDetail);
  React.useLayoutEffect(() => { history = value; auth = authValue; previewUi = previews; });
  return React.createElement("output", null, String(previews.details.size));
}
function DetailProbe() {
  const value = useRouteHistory();
  const authValue = useAuthSession();
  React.useLayoutEffect(() => { history = value; auth = authValue; });
  return React.createElement("output", null, JSON.stringify(value.detail));
}
function ResultProbe() {
  const tree = HasilPage();
  const authValue = useAuthSession();
  const props = tree.props as { result?: OptimizedRouteResult; onEditVehicle?: () => void; children?: React.ReactElement<{ title?: string }> };
  const visible = props.result ?? null;
  const title = props.children?.props.title ?? "loading";
  React.useLayoutEffect(() => {
    auth = authValue;
    resultUi = visible;
    resultErrorTitle = title;
    editVehicle = props.onEditVehicle;
  });
  return React.createElement("output", null, visible ? JSON.stringify(visible) : title);
}
function CoordinatorProbe() {
  const tree = AuthUiCoordinator();
  const authValue = useAuthSession();
  const prompt = (tree.props as { children: React.ReactElement<typeof importPrompt>[] }).children[0]!;
  React.useLayoutEffect(() => { importPrompt = prompt.props; auth = authValue; });
  return React.createElement("output", null, authValue.status);
}
const router = { back: () => undefined, forward: () => undefined, refresh: () => undefined, hmrRefresh: () => undefined, push: () => undefined, replace: () => undefined, prefetch: async () => undefined };
async function flush(): Promise<void> {
  await React.act(async () => { await new Promise<void>((done) => setImmediate(done)); });
}
async function mount(probe: React.FunctionComponent, expectedStatus = "authenticated"): Promise<void> {
  await React.act(async () => { host.root.render(React.createElement(AppRouterContext.Provider, { value: router }, React.createElement(PathnameContext.Provider, { value: "/pelanggan" }, React.createElement(AuthSessionProvider, null, React.createElement(probe))))); });
  await flush();
  assert.equal(auth.status, expectedStatus);
}
async function switchAccount(id: string): Promise<void> {
  currentUser = user(id);
  currentSession = session(currentUser);
  await React.act(async () => { authListener?.("SIGNED_IN", currentSession); });
  await flush();
  assert.equal(auth.user?.id, id);
}

before(async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://auth-fixture.test";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "fixture-anon-key";
  client = createSupabaseBrowserClient();
  await client.auth.stopAutoRefresh();
  globalThis.fetch = fetchFixture;
  ({ useRouteHistory } = await import("@/hooks/use-route-history"));
  ({ default: HasilPage } = await import("@/app/(main)/rute/hasil/page"));
});
beforeEach(() => {
  host = installMountedReactHost();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: resultStorage });
  values.clear();
  resultStorageValues.clear();
  clearGuestIdentityCache();
  setVerifiedAccountCacheOwner(null);
  currentUser = user("a");
  currentSession = session(currentUser);
  verificationCalls = 0;
  storageProbeWrites = 0;
  guestWrites = 0;
  mock.method(storage, "setItem", (key: string, value: string) => {
    if (key === "__rutekunjungan_storage_test__") ++storageProbeWrites;
    if (key === GUEST_STORAGE_KEY) ++guestWrites;
    values.set(key, value);
  });
  mock.method(client.auth, "getSession", async () => ({ data: { session: currentSession }, error: null }));
  mock.method(client.auth, "getUser", async () => {
    ++verificationCalls;
    return { data: { user: currentUser }, error: null };
  });
  mock.method(client.auth, "onAuthStateChange", (listener: typeof authListener) => {
    authListener = listener;
    queueMicrotask(() => listener?.("INITIAL_SESSION", currentSession));
    return { data: { subscription: { unsubscribe: () => { authListener = null; } } } };
  });
  mock.method(client.auth, "signOut", async () => {
    currentSession = null;
    currentUser = null;
    authListener?.("SIGNED_OUT", null);
    return { error: null };
  });
  globalThis.fetch = fetchFixture;
});
afterEach(async () => {
  await React.act(async () => { host.root.unmount(); });
  mock.restoreAll();
  globalThis.fetch = originalFetch;
  host.cleanup();
  Reflect.deleteProperty(globalThis, "localStorage");
  Reflect.deleteProperty(globalThis, "sessionStorage");
});
after(async () => { await client.auth.stopAutoRefresh(); });

describe("actual mounted hooks with ReactDOM and mocked I/O", () => {
  it("measures a real warm 20-preview remount and has zero additional idle envelope reads", async (context) => {
    currentUser = null;
    currentSession = null;
    writeGuestMode("guest");
    writeGuestEnvelope({ ...createDefaultGuestEnvelope(), guestId: "performance-guest", history: Array.from({ length: 20 }, (_, index) => createRouteResult(`profile-${index}`)) });
    fetchHandler = async () => { assert.fail("Guest previews must not use account APIs"); };
    await mount(PreviewProbe, "anonymous");
    assert.equal(previewUi.details.size, 20);
    await mount(HistoryProbe, "anonymous");
    const raw = values.get(GUEST_STORAGE_KEY)!;
    const originalGet = storage.getItem;
    const originalParse = JSON.parse;
    let reads = 0;
    let parses = 0;
    context.mock.method(storage, "getItem", (key: string) => {
      if (key === GUEST_STORAGE_KEY) ++reads;
      return originalGet(key);
    });
    context.mock.method(JSON, "parse", (value: string) => {
      if (value === raw) ++parses;
      return originalParse(value) as unknown;
    });
    await mount(PreviewProbe, "anonymous");
    assert.equal(previewUi.details.size, 20);
    assert.equal(previewUi.loading, false);
    assert.equal(host.container.textContent, "20");
    context.diagnostic(`Warm mounted 20-preview remount: guest envelope reads=${reads}, full envelope parses=${parses}`);
    assert.equal(parses, 21);
    const idleReads = reads;
    await flush();
    await flush();
    assert.equal(reads, idleReads);
  });

  for (const replacement of ["clear", "new-id", "same-id-new-created-at", "same-id-restored-after-clear"] as const) {
    it(`mounted actual result page revokes guest session on cross-tab ${replacement}, clears snapshots and never resurrects history or old result`, async () => {
      currentUser = null;
      currentSession = null;
      writeGuestMode("guest");
      const envelope = { ...createDefaultGuestEnvelope(), guestId: "old-guest" };
      writeGuestEnvelope(envelope);
      const result = createRouteResult("live-history");
      result.estimate = { totalDistanceMeters: 8200, totalDurationSeconds: 2400, estimatedFuelLiters: 1.5, estimatedFuelCost: 15000 };
      saveRouteResultSnapshot(resultStorage, { mode: "guest" }, result);
      fetchHandler = async () => { assert.fail("Guest result must not fetch account data"); };
      await mount(ResultProbe, "anonymous");
      assert.deepEqual(resultUi, result);
      assert.equal(host.container.textContent, JSON.stringify(result));
      assert.equal(resultStorage.getItem(ROUTE_RESULT_SNAPSHOT_KEY), null);
      const staleEdit = editVehicle!;
      await React.act(async () => { staleEdit(); });
      assert.ok(resultStorage.getItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY));
      const oldRaw = values.get(GUEST_STORAGE_KEY)!;
      const writesBeforeReset = guestWrites;
      const fresh = { ...createDefaultGuestEnvelope(), guestId: replacement.startsWith("same-id") ? "old-guest" : "new-guest", createdAt: replacement === "same-id-restored-after-clear" ? envelope.createdAt : "2026-10-04T00:00:00.000Z" };
      const newRaw = replacement === "clear" ? null : JSON.stringify(fresh);
      await React.act(async () => {
        if (newRaw === null) values.delete(GUEST_STORAGE_KEY);
        else values.set(GUEST_STORAGE_KEY, newRaw);
        host.dispatchStorage({ key: GUEST_STORAGE_KEY, oldValue: oldRaw, newValue: replacement === "same-id-restored-after-clear" ? null : newRaw });
      });
      await flush();
      assert.equal(auth.status, "anonymous");
      assert.equal(resultUi, null);
      assert.equal(resultErrorTitle, "Hasil tidak ditemukan");
      assert.equal(resultStorage.getItem(ROUTE_RESULT_SNAPSHOT_KEY), null);
      assert.equal(resultStorage.getItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY), null);
      assert.equal(guestWrites, writesBeforeReset);
      await React.act(async () => { staleEdit(); });
      assert.equal(resultStorage.getItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY), null);
      if (newRaw === null) assert.equal(values.get(GUEST_STORAGE_KEY), undefined);
      else assert.deepEqual(JSON.parse(values.get(GUEST_STORAGE_KEY)!).history, []);
      await React.act(async () => {
        writeGuestEnvelope(fresh);
        saveRouteResultSnapshot(resultStorage, { mode: "guest" }, result);
      });
      const writesAfterNewSession = guestWrites;
      await flush();
      assert.equal(resultUi, null);
      assert.equal(guestWrites, writesAfterNewSession);
      assert.deepEqual(readGuestEnvelope().envelope.history, []);
    });
  }

  it("normal guest settings return remains owner-valid, consumes return once and does not repeat history finalization", async () => {
    currentUser = null;
    currentSession = null;
    writeGuestMode("guest");
    writeGuestEnvelope({ ...createDefaultGuestEnvelope(), guestId: "return-guest" });
    const result = createRouteResult("return-result");
    saveRouteResultSnapshot(resultStorage, { mode: "guest" }, result);
    fetchHandler = async () => { assert.fail("Guest settings return must not fetch account data"); };
    await mount(ResultProbe, "anonymous");
    await React.act(async () => { editVehicle!(); });
    assert.ok(resultStorage.getItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY));
    await React.act(async () => { host.root.render(React.createElement(AuthSessionProvider, null, React.createElement(HistoryProbe))); });
    await flush();
    const sameSession = getIdentityCacheOwner("guest");
    const updated = { ...readGuestEnvelope().envelope, vehicleFuelSettings: { fuelConsumptionKmPerLiter: 20, fuelPricePerLiter: 12000 } };
    await React.act(async () => { writeGuestEnvelope(updated); });
    assert.equal(getIdentityCacheOwner("guest"), sameSession);
    const writesBeforeReturn = guestWrites;
    await mount(ResultProbe, "anonymous");
    assert.equal(resultUi?.routePlanId, result.routePlanId);
    assert.equal(resultUi?.estimate.totalDistanceMeters, result.estimate.totalDistanceMeters);
    assert.equal(resultUi?.estimate.estimatedFuelCost, result.estimate.totalDistanceMeters / 1000 / 20 * 12000);
    assert.equal(resultStorage.getItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY), null);
    assert.equal(guestWrites, writesBeforeReturn);
    const returned = resultUi;
    await flush();
    assert.equal(resultUi, returned);
    assert.equal(guestWrites, writesBeforeReturn);
  });

  it("first guest customer save creates the guest workspace without failing as a stale operation", async () => {
    currentUser = null;
    currentSession = null;
    writeGuestMode("guest");
    fetchHandler = async () => { assert.fail("Guest customers must not fetch account data"); };
    await mount(CustomerProbe, "anonymous");
    assert.equal(getIdentityCacheOwner("guest"), null);
    const tree = () => React.createElement(AppRouterContext.Provider, { value: router }, React.createElement(PathnameContext.Provider, { value: "/pelanggan" }, React.createElement(AuthSessionProvider, null, React.createElement(CustomerProbe))));
    mock.method(storage, "setItem", (key: string, value: string) => {
      values.set(key, value);
      if (key === GUEST_STORAGE_KEY) flushSync(() => host.root.render(tree()));
    });
    Object.defineProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT", { configurable: true, value: false });
    try {
      const created = await customers.createCustomer({ name: "Pelanggan Pertama", address: "Alamat", phone: null, notes: null, latitude: -6.2, longitude: 106.8 });
      assert.equal(created.name, "Pelanggan Pertama");
      await new Promise<void>((done) => setImmediate(done));
    } finally {
      Object.defineProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT", { configurable: true, value: true });
    }
    await flush();
    assert.ok(getIdentityCacheOwner("guest"));
    assert.deepEqual(customers.customers.map((entry) => entry.name), ["Pelanggan Pertama"]);
    assert.equal(customers.error, null);
  });

  it("cross-tab clear while the result page is unmounted removes its guest return snapshot before a new session can consume it", async () => {
    currentUser = null;
    currentSession = null;
    writeGuestMode("guest");
    writeGuestEnvelope({ ...createDefaultGuestEnvelope(), guestId: "departed-guest" });
    saveRouteResultSnapshot(resultStorage, { mode: "guest" }, createRouteResult("departed-result"));
    fetchHandler = async () => { assert.fail("Unexpected account request"); };
    await mount(ResultProbe, "anonymous");
    await React.act(async () => { editVehicle!(); });
    assert.ok(resultStorage.getItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY));
    await mount(HistoryProbe, "anonymous");
    const oldRaw = values.get(GUEST_STORAGE_KEY)!;
    await React.act(async () => {
      values.delete(GUEST_STORAGE_KEY);
      host.dispatchStorage({ key: GUEST_STORAGE_KEY, oldValue: oldRaw, newValue: null });
    });
    await flush();
    assert.equal(resultStorage.getItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY), null);
    await React.act(async () => { writeGuestEnvelope({ ...createDefaultGuestEnvelope(), guestId: "replacement-guest" }); });
    const beforeReturn = guestWrites;
    await mount(ResultProbe, "anonymous");
    assert.equal(resultUi, null);
    assert.equal(resultErrorTitle, "Hasil tidak ditemukan");
    assert.equal(guestWrites, beforeReturn);
    assert.deepEqual(readGuestEnvelope().envelope.history, []);
  });

  it("same-session foreign history deletion evicts mounted selected detail rather than retaining a deleted cached preview", async () => {
    currentUser = null;
    currentSession = null;
    writeGuestMode("guest");
    writeGuestEnvelope({ ...createDefaultGuestEnvelope(), guestId: "detail-delete-session", history: [createRouteResult("deleted-route")] });
    fetchHandler = async () => { assert.fail("Unexpected account request"); };
    await mount(DetailProbe, "anonymous");
    await React.act(async () => { await history.getDetail("deleted-route"); });
    assert.equal(history.detail?.routePlanId, "deleted-route");
    const oldRaw = values.get(GUEST_STORAGE_KEY)!;
    const nextRaw = JSON.stringify({ ...readGuestEnvelope().envelope, history: [] });
    const previousOwner = getIdentityCacheOwner("guest");
    await React.act(async () => {
      values.set(GUEST_STORAGE_KEY, nextRaw);
      host.dispatchStorage({ key: GUEST_STORAGE_KEY, oldValue: oldRaw, newValue: nextRaw });
    });
    await flush();
    assert.equal(getIdentityCacheOwner("guest"), previousOwner);
    assert.equal(history.detail, null);
    assert.equal(host.container.textContent, "null");
    assert.deepEqual(history.history, []);
    await flush();
    assert.equal(history.detail, null);
    assert.deepEqual(readGuestEnvelope().envelope.history, []);
  });

  it("cross-tab same-session metadata updates preserve mounted result while clearing the session still revokes account-independent guest result", async () => {
    currentUser = null;
    currentSession = null;
    writeGuestMode("guest");
    writeGuestEnvelope({ ...createDefaultGuestEnvelope(), guestId: "stable-session" });
    const result = createRouteResult("stable-result");
    saveRouteResultSnapshot(resultStorage, { mode: "guest" }, result);
    fetchHandler = async () => { assert.fail("Unexpected account fetch"); };
    await mount(ResultProbe, "anonymous");
    const oldRaw = values.get(GUEST_STORAGE_KEY)!;
    const updated = { ...readGuestEnvelope().envelope, acknowledgedGuestNoticeAt: date };
    const newRaw = JSON.stringify(updated);
    await React.act(async () => {
      values.set(GUEST_STORAGE_KEY, newRaw);
      host.dispatchStorage({ key: GUEST_STORAGE_KEY, oldValue: oldRaw, newValue: newRaw });
    });
    await flush();
    assert.deepEqual(resultUi, result);
    await React.act(async () => {
      values.clear();
      host.dispatchStorage({ key: null, oldValue: null, newValue: null });
    });
    await flush();
    assert.equal(resultUi, null);
  });

  it("mounted account result keeps verified user/profile guards and is hidden on account replacement", async () => {
    const result = createRouteResult("account-result");
    saveRouteResultSnapshot(resultStorage, { mode: "account", userId: "a" }, result);
    fetchHandler = async (input) => {
      if (String(input) === "/api/settings/vehicle-fuel") return Response.json({ data: { fuelConsumptionKmPerLiter: 45, fuelPricePerLiter: 10000 } });
      assert.fail("Unexpected account result request");
    };
    await mount(ResultProbe);
    assert.deepEqual(resultUi, result);
    const staleEdit = editVehicle!;
    await React.act(async () => { staleEdit(); });
    assert.ok(resultStorage.getItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY));
    await React.act(async () => {
      host.dispatchStorage({ key: GUEST_STORAGE_KEY, oldValue: null, newValue: null });
    });
    await flush();
    assert.deepEqual(resultUi, result);
    assert.ok(resultStorage.getItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY));
    resultStorage.removeItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY);
    await switchAccount("b");
    assert.equal(resultUi, null);
    assert.equal(resultErrorTitle, "Hasil tidak dapat dibuka");
    await React.act(async () => { staleEdit(); });
    assert.equal(resultStorage.getItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY), null);
  });

  for (const resource of ["customers", "history"] as const) {
    it(`replaces delayed cold ${resource} GET after import invalidation, then renders fresh data without a request loop`, async () => {
      const first = deferred<Response>();
      const replacement = deferred<Response>();
      let reads = 0;
      fetchHandler = async (input) => {
        if (String(input) === "/api/auth/import-guest") return Response.json({ data: imported });
        const url = resource === "customers" ? "/api/customers" : "/api/routes/history";
        assert.equal(String(input), url);
        ++reads;
        return reads === 1 ? first.promise : replacement.promise;
      };
      await mount(resource === "customers" ? CustomerProbe : HistoryProbe);
      assert.equal(reads, 1);
      assert.equal(host.container.textContent, "");
      const owner = getIdentityCacheOwner("account", "a")!;
      assert.equal(readIdentityCache(owner, resource), null);
      await React.act(async () => { await importGuestEnvelope("a", createDefaultGuestEnvelope()); });
      await flush();
      assert.equal(reads, 2);
      await React.act(async () => { first.resolve(Response.json({ data: [] })); });
      await flush();
      assert.equal(readIdentityCache(owner, resource), null);
      assert.equal(resource === "customers" ? customers.loading : history.loading, true);
      const fresh = resource === "customers" ? [customer] : [{ ...createRouteSummary(), startLabel: "Imported route" }];
      await React.act(async () => { replacement.resolve(Response.json({ data: fresh })); });
      await flush();
      assert.equal(host.container.textContent, resource === "customers" ? "Imported customer" : "Imported route");
      assert.equal(resource === "customers" ? customers.loading : history.loading, false);
      assert.equal(resource === "customers" ? customers.error : history.error, null);
      await flush();
      assert.equal(reads, 2);
    });
  }

  for (const status of [401, 403]) {
    it(`actual coordinator import catch reconciles ${status} and never resurrects stored userId`, async () => {
      writeGuestEnvelope({ ...createDefaultGuestEnvelope(), customers: [customer] });
      let imports = 0;
      fetchHandler = async (input) => {
        assert.equal(String(input), "/api/auth/import-guest");
        ++imports;
        currentUser = null;
        currentSession = null;
        return Response.json({ error: { code: "AUTH_ERROR", message: "Session rejected" } }, { status });
      };
      await mount(CoordinatorProbe);
      assert.equal(importPrompt.open, true);
      assert.equal(verificationCalls, 1);
      await React.act(async () => { importPrompt.onImport(); });
      await flush();
      assert.equal(imports, 1);
      assert.equal(verificationCalls, 2);
      assert.equal(auth.status, "expired");
      assert.equal(auth.user, null);
      assert.equal(getIdentityCacheOwner("account", "a"), null);
      assert.equal(importPrompt.open, false);
      assert.equal(host.container.textContent, "expired");
    });
  }

  for (const destination of ["same-a", "same-a-uncertain", "different-b", "guest"] as const) {
    it(`late SERVER create acknowledgment after transition to ${destination} invalidates only the same verified account and never patches its stale payload`, async () => {
      const sameOwner = destination.startsWith("same-a");
      const mutationResponse = deferred<Response>();
      const freshRead = deferred<Response>();
      const before = { ...customer, name: "Before commit" };
      const authoritative = { ...customer, id: "created", name: "Authoritative fresh GET" };
      let committed = false;
      let reads = 0;
      fetchHandler = async (input, init) => {
        assert.equal(String(input), "/api/customers");
        if (init?.method === "POST") return mutationResponse.promise;
        ++reads;
        if (committed && currentUser?.id === "a") return freshRead.promise;
        return Response.json({ data: [{ ...before, userId: currentUser!.id }] });
      };
      await mount(CustomerProbe);
      let mutation!: Promise<unknown>;
      await React.act(async () => {
        mutation = customers.createCustomer({ name: "Create", address: "Address", latitude: 1, longitude: 2 }).catch((error: unknown) => error);
      });
      if (destination === "guest") {
        writeGuestEnvelope({ ...createDefaultGuestEnvelope(), customers: [{ ...before, name: "Guest unaffected", userId: undefined }] });
        await React.act(async () => { await auth.continueAsGuest(); });
        await flush();
        assert.equal(auth.status, "anonymous");
      } else {
        await switchAccount("b");
        if (sameOwner) await switchAccount("a");
      }
      const owner = getIdentityCacheOwner(destination === "guest" ? "guest" : "account", sameOwner ? "a" : "b")!;
      const snapshotBeforeAck = readIdentityCache(owner, "customers");
      const readsBeforeAck = reads;
      committed = true;
      await React.act(async () => {
        mutationResponse.resolve(destination === "same-a-uncertain"
          ? Response.json({ error: { code: "SERVER_ERROR", message: "Commit response unavailable" } }, { status: 500 })
          : Response.json({ data: { ...authoritative, name: "Obsolete ACK payload" } }));
        await mutation;
      });
      await flush();
      assert.equal(host.container.textContent, destination === "guest" ? "Guest unaffected" : "Before commit");
      if (sameOwner) {
        assert.equal(reads, readsBeforeAck + 1);
        assert.equal(readIdentityCache(owner, "customers")?.dirty, true);
        assert.equal(readIdentityCache(owner, "customers")?.data, snapshotBeforeAck?.data);
        await React.act(async () => { freshRead.resolve(Response.json({ data: [authoritative, before] })); });
        await flush();
        assert.equal(host.container.textContent, "Authoritative fresh GET|Before commit");
      } else {
        assert.equal(reads, readsBeforeAck);
        assert.equal(readIdentityCache(owner, "customers"), snapshotBeforeAck);
      }
      await flush();
      assert.equal(reads, readsBeforeAck + (sameOwner ? 1 : 0));
    });
  }

  it("late SERVER history deletion after A→B→A refetches the new A list and evicts its selected preview", async () => {
    const pendingDelete = deferred<Response>();
    const freshRead = deferred<Response>();
    const result = createRouteResult("route-1");
    let committed = false;
    let listReads = 0;
    let detailReads = 0;
    fetchHandler = async (input, init) => {
      if (init?.method === "DELETE") return pendingDelete.promise;
      if (String(input) === "/api/routes/history") {
        ++listReads;
        return committed ? freshRead.promise : Response.json({ data: [createRouteSummary()] });
      }
      assert.equal(String(input), "/api/routes/history/route-1");
      ++detailReads;
      return Response.json({ data: result });
    };
    await mount(DetailProbe);
    await React.act(async () => { await history.getDetail("route-1"); });
    let deletion!: Promise<unknown>;
    await React.act(async () => { deletion = history.deleteHistory("route-1").catch((error: unknown) => error); });
    await switchAccount("b");
    await switchAccount("a");
    await React.act(async () => { await history.getDetail("route-1"); });
    assert.equal(history.detail?.routePlanId, "route-1");
    const listsBeforeAck = listReads;
    const detailsBeforeAck = detailReads;
    committed = true;
    await React.act(async () => {
      pendingDelete.resolve(Response.json({ data: { id: "route-1" } }));
      await deletion;
    });
    await flush();
    assert.equal(history.detail, null);
    assert.equal(host.container.textContent, "null");
    assert.equal(listReads, listsBeforeAck + 1);
    assert.equal(detailReads, detailsBeforeAck);
    await React.act(async () => { freshRead.resolve(Response.json({ data: [] })); });
    await flush();
    assert.deepEqual(history.history, []);
    assert.equal(listReads, listsBeforeAck + 1);
  });

  it("mounted selected guest detail refreshes changed stops, geometry and estimates on the SAME ID without remount or query loop", async () => {
    currentUser = null;
    currentSession = null;
    writeGuestMode("guest");
    const first = createRouteResult("same-route");
    writeGuestEnvelope({ ...createDefaultGuestEnvelope(), history: [first] });
    fetchHandler = async () => { assert.fail("Guest detail must not fetch account APIs"); };
    await mount(DetailProbe, "anonymous");
    await React.act(async () => { await history.getDetail("same-route"); });
    await flush();
    assert.equal(history.detail?.routePlanId, "same-route");
    const changed = structuredClone(first);
    changed.orderedStops[0]!.nameSnapshot = "Changed start";
    changed.routeGeometry = { type: "LineString", coordinates: [[106, -6], [107, -7]] };
    changed.estimate.totalDistanceMeters = first.estimate.totalDistanceMeters + 777;
    changed.estimate.estimatedFuelCost = first.estimate.estimatedFuelCost + 999;
    let probesAfterWrite = 0;
    await React.act(async () => {
      writeGuestEnvelope({ ...readGuestEnvelope().envelope, history: [changed] });
      probesAfterWrite = storageProbeWrites;
    });
    await flush();
    assert.deepEqual(history.detail, changed);
    assert.equal(host.container.textContent, JSON.stringify(changed));
    assert.equal(storageProbeWrites - probesAfterWrite, 2);
    const stableDetail = history.detail;
    const stableReads = storageProbeWrites;
    await flush();
    await flush();
    assert.equal(history.detail, stableDetail);
    assert.equal(storageProbeWrites, stableReads);
    assert.equal(history.detailLoading, false);
    assert.equal(history.detailError, null);
  });

  it("cold selected detail invalidation starts exactly one replacement and ignores the rejected old completion", async () => {
    const first = deferred<Response>();
    const replacement = deferred<Response>();
    let detailReads = 0;
    fetchHandler = async (input) => {
      if (String(input) === "/api/routes/history") return Response.json({ data: [] });
      assert.equal(String(input), "/api/routes/history/cold-route");
      ++detailReads;
      return detailReads === 1 ? first.promise : replacement.promise;
    };
    await mount(DetailProbe);
    let original!: Promise<unknown>;
    await React.act(async () => { original = history.getDetail("cold-route").catch((error: unknown) => error); });
    const owner = getIdentityCacheOwner("account", "a")!;
    assert.equal(detailReads, 1);
    assert.equal(history.detail, null);
    assert.equal(history.detailLoading, true);
    assert.equal(readIdentityCache(owner, "history:cold-route"), null);
    await React.act(async () => { invalidateHistoryCache(owner); });
    await flush();
    assert.equal(detailReads, 2);
    await React.act(async () => {
      first.resolve(Response.json({ data: createRouteResult("cold-route") }));
      const rejected = await original;
      assert.ok(rejected instanceof Error);
      assert.match(rejected.message, /Pratinjau riwayat telah berubah/);
    });
    await flush();
    assert.equal(history.detail, null);
    assert.equal(history.detailLoading, true);
    assert.equal(history.detailError, null);
    assert.equal(readIdentityCache(owner, "history:cold-route"), null);
    const fresh = createRouteResult("cold-route");
    fresh.orderedStops[0]!.nameSnapshot = "Replacement detail";
    await React.act(async () => { replacement.resolve(Response.json({ data: fresh })); });
    await flush();
    assert.deepEqual(history.detail, fresh);
    assert.equal(host.container.textContent, JSON.stringify(fresh));
    assert.equal(history.detailLoading, false);
    assert.equal(history.detailError, null);
    await flush();
    await flush();
    assert.equal(detailReads, 2);
  });

  it("switching the selected ID during cold invalidation supersedes old selection and keeps the new pending detail unaffected", async () => {
    const old = deferred<Response>();
    const replacement = deferred<Response>();
    const selected = deferred<Response>();
    let readsA = 0;
    let readsB = 0;
    fetchHandler = async (input) => {
      if (String(input) === "/api/routes/history") return Response.json({ data: [] });
      if (String(input) === "/api/routes/history/route-a") return ++readsA === 1 ? old.promise : replacement.promise;
      assert.equal(String(input), "/api/routes/history/route-b");
      ++readsB;
      return selected.promise;
    };
    await mount(DetailProbe);
    let original!: Promise<unknown>;
    await React.act(async () => { original = history.getDetail("route-a").catch((error: unknown) => error); });
    const owner = getIdentityCacheOwner("account", "a")!;
    await React.act(async () => { invalidateHistoryCache(owner); });
    assert.equal(readsA, 2);
    let selectedRequest!: Promise<unknown>;
    await React.act(async () => { selectedRequest = history.getDetail("route-b"); });
    await React.act(async () => {
      old.resolve(Response.json({ data: createRouteResult("route-a") }));
      await original;
      replacement.resolve(Response.json({ data: createRouteResult("route-a") }));
    });
    await flush();
    assert.equal(history.detail, null);
    assert.equal(history.detailLoading, true);
    assert.equal(history.detailError, null);
    assert.ok(readIdentityCache(owner, "history:route-a"));
    await React.act(async () => { invalidateIdentityCache(owner, "history:route-a"); });
    assert.equal(readsA, 2);
    assert.equal(readsB, 1);
    const fresh = createRouteResult("route-b");
    await React.act(async () => {
      selected.resolve(Response.json({ data: fresh }));
      await selectedRequest;
    });
    await flush();
    assert.deepEqual(history.detail, fresh);
    assert.equal(host.container.textContent, JSON.stringify(fresh));
    assert.equal(history.detailLoading, false);
    assert.equal(history.detailError, null);
    await flush();
    assert.equal(readsA, 2);
    assert.equal(readsB, 1);
  });

  it("parallel preview reads cache each ID independently but an older completion cannot replace the last requested selected detail", async () => {
    const first = deferred<Response>();
    const last = deferred<Response>();
    const fresh = deferred<Response>();
    let readsA = 0;
    let readsB = 0;
    fetchHandler = async (input) => {
      if (String(input) === "/api/routes/history") return Response.json({ data: [] });
      if (String(input) === "/api/routes/history/route-a") {
        ++readsA;
        return first.promise;
      }
      assert.equal(String(input), "/api/routes/history/route-b");
      return ++readsB === 1 ? last.promise : fresh.promise;
    };
    await mount(DetailProbe);
    let previews!: Promise<unknown[]>;
    await React.act(async () => { previews = Promise.all([history.getDetail("route-a"), history.getDetail("route-b")]); });
    const b = createRouteResult("route-b");
    await React.act(async () => { last.resolve(Response.json({ data: b })); });
    await flush();
    assert.deepEqual(history.detail, b);
    const a = createRouteResult("route-a");
    await React.act(async () => {
      first.resolve(Response.json({ data: a }));
      assert.deepEqual(await previews, [a, b]);
    });
    await flush();
    const owner = getIdentityCacheOwner("account", "a")!;
    assert.ok(readIdentityCache(owner, "history:route-a"));
    assert.ok(readIdentityCache(owner, "history:route-b"));
    assert.deepEqual(history.detail, b);
    await React.act(async () => { invalidateHistoryCache(owner); });
    await flush();
    assert.equal(readsA, 1);
    assert.equal(readsB, 2);
    await React.act(async () => { fresh.resolve(Response.json({ data: b })); });
    await flush();
    assert.deepEqual(history.detail, b);
    assert.equal(history.detailLoading, false);
    assert.equal(history.detailError, null);
    assert.equal(readsA, 1);
    assert.equal(readsB, 2);
  });

  it("failed dirty detail revalidation retains mounted cached detail silently and does not retry in a loop", async () => {
    const result = createRouteResult("route-1");
    let detailReads = 0;
    fetchHandler = async (input) => {
      if (String(input) === "/api/routes/history") return Response.json({ data: [createRouteSummary()] });
      ++detailReads;
      if (detailReads > 1) throw new Error("Offline");
      return Response.json({ data: result });
    };
    await mount(DetailProbe);
    await React.act(async () => { await history.getDetail("route-1"); });
    const cached = history.detail;
    await React.act(async () => { invalidateHistoryCache(getIdentityCacheOwner("account", "a")); });
    await flush();
    assert.equal(history.detail, cached);
    assert.equal(host.container.textContent, JSON.stringify(cached));
    assert.equal(history.detailError, null);
    assert.equal(history.error, null);
    assert.equal(history.detailLoading, false);
    assert.equal(detailReads, 2);
    await flush();
    assert.equal(detailReads, 2);
  });
});
