import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { afterEach, beforeEach, describe, it } from "node:test";
import * as React from "react";
import { createRoot, type Root } from "react-dom/client";
import ts from "typescript";
import { Prisma } from "@prisma/client";
import { matchesTerminalResultDraft } from "@/components/route/optimization-request-guard";
import { useRouteDraft, type UseRouteDraftReturn } from "@/hooks/use-route-draft";
import { createDefaultGuestEnvelope, GUEST_STORAGE_KEY, MODE_STORAGE_KEY, type GuestEnvelope } from "@/lib/guest/types";
import { readGuestEnvelope } from "@/lib/guest/store";
import { addGuestHistoryEntry } from "@/lib/guest/history";
import { deleteGuestCustomer } from "@/lib/guest/customers";
import { getRouteDraftInputKey } from "@/lib/routes/step-navigation";
import { ROUTE_RESULT_SNAPSHOT_KEY, saveRouteResultSnapshot } from "@/lib/routes/optimize-consumer";
import type { AuthSessionStatus } from "@/lib/auth/session-state";
import type { Customer, LocationPoint, OptimizedRouteResult, RoutePlanDraft } from "@/types/domain";

const require = createRequire(import.meta.url);
const date = "2026-10-04T00:00:00.000Z";
const start: LocationPoint = { label: "Kantor", address: "Jl. Merdeka", latitude: -6.2, longitude: 106.8, source: "map" };
const end: LocationPoint = { ...start, label: "Gudang", address: "Jl. Akhir", longitude: 106.84 };
const customers: Customer[] = [1, 2].map((index) => ({ id: `c${index}`, name: `Pelanggan ${index}`, address: `Jl. Pelanggan ${index}`, latitude: -6.2 - index / 100, longitude: 106.8 + index / 100, createdAt: date, updatedAt: date }));
const result: OptimizedRouteResult = {
  routePlanId: "mounted-result",
  orderedStops: [
    { id: "s-start", orderIndex: 0, stopType: "start", customerId: null, nameSnapshot: start.label, addressSnapshot: start.address, latitude: start.latitude, longitude: start.longitude },
    ...[...customers].reverse().map((customer, index) => ({ id: `stop-${customer.id}`, customerId: customer.id, orderIndex: index + 1, stopType: "customer" as const, nameSnapshot: customer.name, addressSnapshot: customer.address, latitude: customer.latitude, longitude: customer.longitude })),
    { id: "s-end", orderIndex: 3, stopType: "end", customerId: null, nameSnapshot: end.label, addressSnapshot: end.address, latitude: end.latitude, longitude: end.longitude },
  ],
  estimate: { totalDistanceMeters: 4000, totalDurationSeconds: 600, estimatedFuelLiters: 0.1, estimatedFuelCost: 1000 },
  googleMapsSegments: [],
  createdAt: date,
};

function draft(overrides: Partial<RoutePlanDraft> = {}): RoutePlanDraft {
  return { id: "mounted-draft", currentStep: "result", maxReachedStep: 5, startPoint: start, selectedCustomerIds: ["c1", "c2"], endPoint: end, endPointMode: "different_location", updatedAt: date, ...overrides };
}

function envelope(activeRouteDraft: RoutePlanDraft | null = draft()): GuestEnvelope {
  return { ...createDefaultGuestEnvelope(new Date(date)), guestId: "mounted-guest", customers, activeRouteDraft };
}

class HostNode {
  readonly nodeType: number = 1;
  readonly namespaceURI = "http://www.w3.org/1999/xhtml";
  readonly style = {};
  readonly childNodes: HostNode[] = [];
  readonly tagName: string;
  readonly nodeName: string;
  parentNode: HostNode | null = null;
  private text = "";
  constructor(readonly ownerDocument: HostDocument, tag: string) { this.tagName = tag.toUpperCase(); this.nodeName = this.tagName; }
  get firstChild() { return this.childNodes[0] ?? null; }
  get textContent(): string { return this.text + this.childNodes.map((child) => child.textContent).join(""); }
  set textContent(value: string) { this.text = value; this.childNodes.splice(0); }
  appendChild(child: HostNode) { if (child.parentNode) child.parentNode.removeChild(child); this.childNodes.push(child); child.parentNode = this; return child; }
  removeChild(child: HostNode) { const index = this.childNodes.indexOf(child); if (index >= 0) this.childNodes.splice(index, 1); child.parentNode = null; return child; }
  insertBefore(child: HostNode, before: HostNode) { if (child.parentNode) child.parentNode.removeChild(child); this.childNodes.splice(this.childNodes.indexOf(before), 0, child); child.parentNode = this; return child; }
  addEventListener(): void {}
  removeEventListener(): void {}
  setAttribute(): void {}
  removeAttribute(): void {}
}

class HostText extends HostNode {
  readonly nodeType = 3;
  constructor(document: HostDocument, value: string) { super(document, "#text"); this.textContent = value; }
  get nodeValue() { return this.textContent; }
  set nodeValue(value: string) { this.textContent = value; }
}

class HostDocument {
  readonly nodeType = 9;
  readonly documentElement = new HostNode(this, "html");
  readonly activeElement = null;
  defaultView: object | null = null;
  createElement(tag: string) { return new HostNode(this, tag); }
  createTextNode(value: string) { return new HostText(this, value); }
  addEventListener(): void {}
  removeEventListener(): void {}
}

function loadModule(path: string, mocks: Record<string, unknown>): Record<string, unknown> {
  const file = new URL(`../../${path}`, import.meta.url);
  const compiled = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true }, fileName: file.pathname }).outputText;
  const compiledModule = { exports: {} as Record<string, unknown> };
  const load = (name: string): unknown => Object.hasOwn(mocks, name) ? mocks[name] : require(name);
  new Function("require", "module", "exports", compiled)(load, compiledModule, compiledModule.exports);
  return compiledModule.exports;
}

describe("mounted page integration", () => {
  let root: Root;
  let page: React.ComponentType;
  let auth: { status: AuthSessionStatus; user: { id: string } | null; profile: { id: string } | null };
  let captures: Map<string, Record<string, unknown>>;
  let pushes: string[];
  let replaces: string[];
  let values: Map<string, string>;
  let sessionValues: Map<string, string>;
  let listeners: Set<(event: StorageEvent) => void>;
  let deferredBootstrap: Array<() => void>;
  let delayBootstrap: boolean;
  let failClearWrites: boolean;
  let failHistoryWrites: boolean;
  let beforeCreation: (() => void) | null;
  let clearCalls: Array<{ loading: boolean; acknowledged: boolean }>;
  let historyWrites: number;
  let historyCalls: number;
  let reads: number;
  let storage: Storage;
  let sessionStorage: Storage;
  const nativeQueueMicrotask = globalThis.queueMicrotask;
  const nativeFetch = globalThis.fetch;

  function memoryStorage(map: Map<string, string>, guest = false): Storage {
    return {
      get length() { return map.size; },
      clear: () => map.clear(),
      getItem: (key) => { if (guest) ++reads; return map.get(key) ?? null; },
      key: (index) => [...map.keys()][index] ?? null,
      removeItem: (key) => { map.delete(key); },
      setItem: (key, value) => {
        if (guest && key === GUEST_STORAGE_KEY) {
          const next = JSON.parse(value) as GuestEnvelope;
          if ((failClearWrites && next.activeRouteDraft === null) || (failHistoryWrites && next.history.length > 0 && next.activeRouteDraft !== null)) throw Object.assign(new Error("Quota"), { name: "QuotaExceededError" });
          if (next.history.length > 0 && next.activeRouteDraft !== null) ++historyWrites;
        }
        map.set(key, value);
      },
    };
  }

  function capturedComponent(name: string) {
    return function TestPort(props: Record<string, unknown>) {
      captures.set(name, props);
      return React.createElement("div", null, (props.children ?? props.title ?? null) as React.ReactNode);
    };
  }

  function useTrackedDraft(): UseRouteDraftReturn {
    const api = useRouteDraft();
    const { clearDraft, loading, startNewDraft } = api;
    return {
      ...api,
      clearDraft: React.useCallback(() => {
        const acknowledged = clearDraft();
        clearCalls.push({ loading, acknowledged });
        return acknowledged;
      }, [clearDraft, loading]),
      startNewDraft: React.useCallback(() => { beforeCreation?.(); startNewDraft(); }, [startNewDraft]),
    };
  }

  function mocks(): Record<string, unknown> {
    return {
      "next/navigation": { useRouter: () => ({ push: (path: string) => pushes.push(path), replace: (path: string) => replaces.push(path) }) },
      "next/link": { __esModule: true, default: capturedComponent("Link") },
      "lucide-react": new Proxy({}, { get: () => () => null }),
      "@/hooks/use-route-draft": { useRouteDraft: useTrackedDraft },
      "@/components/auth/AuthSessionProvider": { useAuthSession: () => auth },
      "@/hooks/use-vehicle-fuel-settings": { useVehicleFuelSettings: () => ({ settings: { fuelConsumptionKmPerLiter: 45, fuelPricePerLiter: 10000 }, loading: false, error: null, refresh: async () => undefined }) },
      "@/hooks/use-customers": { useCustomers: () => ({ customers, loading: false, ready: true, error: null, refresh: async () => undefined }) },
      "@/hooks/use-route-history": { useRouteHistory: () => ({ mode: "guest", userId: null, history: [], loading: false, error: null, refresh: async () => undefined, getDetail: async () => undefined }) },
      "@/components/history/use-history-detail-previews": { useHistoryDetailPreviews: () => ({ details: new Map(), failedIds: new Set(), loading: false }) },
      "@/components/history/HistoryCard": { HistoryCard: capturedComponent("HistoryCard") },
      "@/components/layout/AppShell": { AppShell: capturedComponent("AppShell") },
      "@/components/layout/shell-width": { getShellWidthClass: () => "max-w-5xl" },
      "@/components/route/RouteResult": { RouteResult: capturedComponent("RouteResult") },
      "@/components/route/RouteConfirmation": { RouteConfirmation: capturedComponent("RouteConfirmation") },
      "@/components/route/RouteFlowShell": { RouteFlowHeader: capturedComponent("Header"), RouteFlowShell: capturedComponent("Shell") },
      "@/components/ui/loading-state": { LoadingState: capturedComponent("LoadingState") },
      "@/components/ui/error-state": { ErrorState: capturedComponent("ErrorState") },
      "@/components/ui/empty-state": { EmptyState: capturedComponent("EmptyState") },
      "@/components/ui/button": { Button: capturedComponent("Button") },
      "@/components/ui/card": { Card: capturedComponent("Card") },
      "@/components/route/PlanTodayCard": { PlanTodayCard: capturedComponent("PlanTodayCard") },
      "@/lib/guest/history": { addGuestHistoryEntry: (entry: OptimizedRouteResult) => { ++historyCalls; addGuestHistoryEntry(entry); } },
    };
  }

  function getPage(path: string): React.ComponentType {
    const ports = mocks();
    const navigation = loadModule("components/route/use-route-step-navigation.ts", ports);
    ports["@/components/route/use-route-step-navigation"] = navigation;
    return loadModule(path, ports).default as React.ComponentType;
  }

  async function render(next?: React.ComponentType, strict = false) {
    if (next) page = next;
    await React.act(async () => { root.render(strict ? React.createElement(React.StrictMode, null, React.createElement(page)) : React.createElement(page)); });
  }

  async function releaseBootstrap() {
    delayBootstrap = false;
    await React.act(async () => { for (const callback of deferredBootstrap.splice(0)) callback(); });
  }

  async function click(name: string, action = "onRetry") {
    const callback = captures.get(name)?.[action];
    assert.equal(typeof callback, "function");
    await React.act(async () => { (callback as () => void)(); });
  }

  const current = () => readGuestEnvelope().envelope;

  async function emit(key: string | null) {
    await React.act(async () => { for (const listener of listeners) listener({ key, storageArea: storage } as StorageEvent); });
  }

  beforeEach(() => {
    captures = new Map(); pushes = []; replaces = []; values = new Map(); sessionValues = new Map(); listeners = new Set(); deferredBootstrap = [];
    delayBootstrap = false; failClearWrites = false; failHistoryWrites = false; beforeCreation = null; clearCalls = []; historyWrites = 0; historyCalls = 0; reads = 0;
    auth = { status: "anonymous", user: null, profile: null };
    storage = memoryStorage(values, true); sessionStorage = memoryStorage(sessionValues);
    const document = new HostDocument();
    const window = {
      document, HTMLElement: HostNode, HTMLIFrameElement: class {},
      addEventListener: (type: string, callback: (event: StorageEvent) => void) => { if (type === "storage") listeners.add(callback); },
      removeEventListener: (type: string, callback: (event: StorageEvent) => void) => { if (type === "storage") listeners.delete(callback); },
    };
    document.defaultView = window;
    for (const [key, value] of Object.entries({ window, document, localStorage: storage, sessionStorage, IS_REACT_ACT_ENVIRONMENT: true })) Object.defineProperty(globalThis, key, { configurable: true, value });
    globalThis.queueMicrotask = (callback) => {
      if (delayBootstrap && new Error().stack?.includes("hooks/use-route-draft")) deferredBootstrap.push(callback);
      else nativeQueueMicrotask(callback);
    };
    values.set(GUEST_STORAGE_KEY, JSON.stringify(envelope()));
    values.set(MODE_STORAGE_KEY, "guest");
    saveRouteResultSnapshot(sessionStorage, { mode: "guest" }, result);
    root = createRoot(document.createElement("div") as unknown as HTMLElement);
  });

  afterEach(async () => {
    globalThis.queueMicrotask = nativeQueueMicrotask;
    globalThis.fetch = nativeFetch;
    await React.act(async () => { root.unmount(); });
    for (const key of ["window", "document", "localStorage", "sessionStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, key);
  });

  it("waits for asynchronous draft binding and clears only after persisted acknowledgement; every result customer becomes deletable", async () => {
    delayBootstrap = true;
    await render(getPage("app/(main)/rute/hasil/page.tsx"), true);
    assert.ok(deferredBootstrap.length > 0);
    assert.equal(clearCalls.length, 0);
    assert.equal(historyCalls, 0);
    assert.equal(current().activeRouteDraft?.currentStep, "result");
    assert.equal(sessionValues.get(ROUTE_RESULT_SNAPSHOT_KEY), undefined);
    await releaseBootstrap();
    assert.deepEqual(clearCalls, [{ loading: false, acknowledged: true }]);
    assert.equal(current().activeRouteDraft, null);
    assert.equal(historyCalls, 1);
    assert.equal(current().history.length, 1);
    for (const customer of customers) assert.doesNotThrow(() => deleteGuestCustomer(customer.id));
    assert.equal(current().customers.length, 0);
  });

  it("waits for verified auth after draft readiness before finalizing", async () => {
    auth.status = "loading";
    await render(getPage("app/(main)/rute/hasil/page.tsx"));
    assert.equal(clearCalls.length, 0);
    assert.equal(historyCalls, 0);
    auth.status = "anonymous";
    await render();
    assert.equal(clearCalls[0]?.acknowledged, true);
    assert.equal(current().activeRouteDraft, null);
  });

  it("mounted original account HasilPage acknowledges terminal cleanup after DB Decimal(8) endpoint readback", async () => {
    auth = { status: "authenticated", user: { id: "account-a" }, profile: { id: "account-a" } };
    values.set(MODE_STORAGE_KEY, "account");
    const preciseStart = { ...start, latitude: -6.208763412345, longitude: 106.845599234567 };
    const preciseEnd = { ...end, latitude: -6.214620078901, longitude: 106.824890056789 };
    const terminal = draft({ startPoint: preciseStart, endPoint: preciseEnd });
    const inputKey = getRouteDraftInputKey(terminal);
    const accountResult = structuredClone(result);
    accountResult.orderedStops[0] = { ...accountResult.orderedStops[0]!, latitude: -6.20876341, longitude: 106.84559923 };
    accountResult.orderedStops[3] = { ...accountResult.orderedStops[3]!, latitude: -6.21462008, longitude: 106.82489006 };
    values.set(GUEST_STORAGE_KEY, JSON.stringify(envelope(terminal)));
    saveRouteResultSnapshot(sessionStorage, { mode: "account", userId: "account-a" }, accountResult);
    delayBootstrap = true;
    await render(getPage("app/(main)/rute/hasil/page.tsx"));
    assert.equal(clearCalls.length, 0);
    assert.equal(getRouteDraftInputKey(current().activeRouteDraft!), inputKey);
    await releaseBootstrap();
    assert.deepEqual(clearCalls, [{ loading: false, acknowledged: true }]);
    assert.equal(current().activeRouteDraft, null);
    assert.equal(historyCalls, 0);
    assert.deepEqual(captures.get("RouteResult")?.result, accountResult);
    await render();
    assert.equal(clearCalls.length, 1);
  });

  it("account cleanup rejects a coordinate difference beyond DB precision and an altered customer set", async () => {
    auth = { status: "authenticated", user: { id: "account-a" }, profile: { id: "account-a" } };
    values.set(MODE_STORAGE_KEY, "account");
    const preciseStart = { ...start, latitude: -6.208763412345 };
    const terminal = draft({ startPoint: preciseStart });
    const rounded = structuredClone(result);
    rounded.orderedStops[0]!.latitude = -6.20876341;
    const differentCoordinate = structuredClone(rounded);
    differentCoordinate.orderedStops[0]!.latitude = -6.20876342;
    const differentCustomers = structuredClone(rounded);
    differentCustomers.orderedStops[1]!.customerId = "different-customer";
    for (const mismatch of [differentCoordinate, differentCustomers]) {
      if (page) await React.act(async () => { root.render(null); });
      clearCalls = [];
      values.set(GUEST_STORAGE_KEY, JSON.stringify(envelope(terminal)));
      saveRouteResultSnapshot(sessionStorage, { mode: "account", userId: "account-a" }, mismatch);
      await render(getPage("app/(main)/rute/hasil/page.tsx"));
      assert.equal(clearCalls.length, 0);
      assert.deepEqual(current().activeRouteDraft, terminal);
      assert.equal(historyCalls, 0);
    }
  });

  it("comparison follows existing Prisma Decimal HALF_UP semantics at positive/negative ties and exponent notation", () => {
    for (const coordinate of [1.000000005, -1.000000005, 6.208763415, -6.208763415, 5e-9, -5e-9, 4.999999999e-9, -4.999999999e-9, 1e-8, -1e-8, Number.MIN_VALUE, -Number.MIN_VALUE]) {
      const point = { ...start, latitude: coordinate };
      const terminal = draft({ startPoint: point });
      const persisted = structuredClone(result);
      const rounded = new Prisma.Decimal(coordinate).toDecimalPlaces(8, Prisma.Decimal.ROUND_HALF_UP).toNumber();
      persisted.orderedStops[0]!.latitude = rounded;
      assert.equal(matchesTerminalResultDraft(terminal, persisted), true, String(coordinate));
      persisted.orderedStops[0]!.latitude = new Prisma.Decimal(rounded).plus("0.00000001").toNumber();
      assert.equal(matchesTerminalResultDraft(terminal, persisted), false, String(coordinate));
    }
    for (const coordinate of [106.800000005, -106.800000005]) {
      const terminal = draft({ startPoint: { ...start, longitude: coordinate } });
      const persisted = structuredClone(result);
      persisted.orderedStops[0]!.longitude = new Prisma.Decimal(coordinate).toDecimalPlaces(8, Prisma.Decimal.ROUND_HALF_UP).toNumber();
      assert.equal(matchesTerminalResultDraft(terminal, persisted), true);
    }
  });

  it("guest full-precision equality remains valid and labels, addresses, finite numbers and exact customer membership remain required", () => {
    const preciseStart = { ...start, latitude: -6.208763412345, longitude: 106.845599234567 };
    const terminal = draft({ startPoint: preciseStart });
    const guest = structuredClone(result);
    guest.orderedStops[0] = { ...guest.orderedStops[0]!, latitude: preciseStart.latitude, longitude: preciseStart.longitude };
    const key = getRouteDraftInputKey(terminal);
    assert.equal(matchesTerminalResultDraft(terminal, guest), true);
    assert.equal(getRouteDraftInputKey(terminal), key);
    for (const stopChange of [{ nameSnapshot: "Changed" }, { addressSnapshot: "Changed" }, { latitude: NaN }, { longitude: Infinity }, { latitude: -Infinity }]) {
      const changed = structuredClone(guest);
      changed.orderedStops[0] = { ...changed.orderedStops[0]!, ...stopChange };
      assert.equal(matchesTerminalResultDraft(terminal, changed), false);
    }
    const nan = structuredClone(guest);
    nan.orderedStops[0]!.latitude = NaN;
    assert.equal(matchesTerminalResultDraft(draft({ startPoint: { ...preciseStart, latitude: NaN } }), nan), false);
    const duplicate = structuredClone(guest);
    duplicate.orderedStops[1]!.customerId = duplicate.orderedStops[2]!.customerId;
    assert.equal(matchesTerminalResultDraft(terminal, duplicate), false);
    assert.equal(getRouteDraftInputKey(terminal), key);
  });

  it("offers a bounded explicit retry after clear failure without writing guest history again", async () => {
    failClearWrites = true;
    await render(getPage("app/(main)/rute/hasil/page.tsx"));
    assert.deepEqual(clearCalls, [{ loading: false, acknowledged: false }]);
    assert.equal(historyCalls, 1);
    assert.equal(historyWrites, 1);
    assert.equal(current().activeRouteDraft?.currentStep, "result");
    await render();
    assert.equal(clearCalls.length, 1);
    failClearWrites = false;
    await click("ErrorState");
    assert.equal(clearCalls[1]?.acknowledged, true);
    assert.equal(historyCalls, 1);
    assert.equal(current().history.length, 1);
    assert.equal(current().activeRouteDraft, null);
  });

  it("does not clear when history persistence fails and retries the unacknowledged write", async () => {
    failHistoryWrites = true;
    await render(getPage("app/(main)/rute/hasil/page.tsx"));
    assert.equal(clearCalls.length, 0);
    assert.equal(current().history.length, 0);
    failHistoryWrites = false;
    await click("ErrorState");
    assert.equal(historyCalls, 2);
    assert.equal(historyWrites, 1);
    assert.equal(clearCalls[0]?.acknowledged, true);
    assert.equal(current().history.length, 1);
  });

  it("does not clear a new editable plan or a same-input terminal replacement after snapshot consumption", async () => {
    for (const replacement of [draft({ id: "new-plan", currentStep: "start", maxReachedStep: 1, startPoint: null, selectedCustomerIds: [] }), draft({ id: "new-terminal" })]) {
      if (page) { await React.act(async () => { root.render(null); }); }
      clearCalls = []; historyCalls = 0; captures.clear();
      values.set(GUEST_STORAGE_KEY, JSON.stringify(envelope()));
      saveRouteResultSnapshot(sessionStorage, { mode: "guest" }, result);
      delayBootstrap = true;
      await render(getPage("app/(main)/rute/hasil/page.tsx"));
      values.set(GUEST_STORAGE_KEY, JSON.stringify(envelope(replacement)));
      await releaseBootstrap();
      assert.equal(clearCalls.length, 0);
      assert.equal(current().activeRouteDraft?.id, replacement.id);
      assert.equal(historyCalls, 1);
    }
  });

  it("clear retry cannot erase a replacement plan created while the old result is mounted", async () => {
    failClearWrites = true;
    await render(getPage("app/(main)/rute/hasil/page.tsx"));
    const replacement = draft({ id: "new-plan", currentStep: "start", maxReachedStep: 1 });
    values.set(GUEST_STORAGE_KEY, JSON.stringify({ ...current(), activeRouteDraft: replacement }));
    failClearWrites = false;
    await click("ErrorState");
    assert.equal(clearCalls.length, 1);
    assert.equal(current().activeRouteDraft?.id, replacement.id);
    assert.equal(historyCalls, 1);
  });

  it("requires matching endpoints and the exact customer set before terminal cleanup", async () => {
    for (const mismatch of [draft({ endPoint: { ...end, longitude: 107 } }), draft({ selectedCustomerIds: ["c1", "unknown"] }), draft({ selectedCustomerIds: ["c1", "c1"] })]) {
      if (page) { await React.act(async () => { root.render(null); }); }
      clearCalls = [];
      values.set(GUEST_STORAGE_KEY, JSON.stringify(envelope(mismatch)));
      saveRouteResultSnapshot(sessionStorage, { mode: "guest" }, result);
      await render(getPage("app/(main)/rute/hasil/page.tsx"));
      assert.equal(clearCalls.length, 0);
      assert.ok(current().activeRouteDraft);
    }
  });

  it("does not finalize or import an old result into a replacement guest session", async () => {
    delayBootstrap = true;
    await render(getPage("app/(main)/rute/hasil/page.tsx"));
    values.set(GUEST_STORAGE_KEY, JSON.stringify({ ...envelope(), guestId: "other-guest", createdAt: "2026-10-05T00:00:00.000Z" }));
    await releaseBootstrap();
    assert.equal(clearCalls.length, 0);
    assert.equal(historyCalls, 0);
    assert.equal(current().guestId, "other-guest");
  });

  it("Beranda CTA enters the explicit controller; valid creation reaches step 1 only after persistence", async () => {
    await render(getPage("app/(main)/beranda/page.tsx"));
    await click("PlanTodayCard", "onCreate");
    assert.deepEqual(pushes, ["/rute"]);
    assert.equal(current().activeRouteDraft?.id, "mounted-draft");
    await render(getPage("app/(main)/rute/page.tsx"));
    assert.deepEqual(replaces, ["/rute/titik-awal"]);
    assert.equal(current().activeRouteDraft?.currentStep, "start");
    assert.equal(current().activeRouteDraft?.maxReachedStep, 1);
    assert.notEqual(current().activeRouteDraft?.id, "mounted-draft");
  });

  it("Beranda offers resume and confirmed replacement for an unfinished draft", async () => {
    values.set(GUEST_STORAGE_KEY, JSON.stringify(envelope(draft({ currentStep: "end", maxReachedStep: 3 }))));
    await render(getPage("app/(main)/beranda/page.tsx"));
    assert.deepEqual(captures.get("PlanTodayCard")?.resumable, { step: "end", stepNumber: 3, customerCount: 2 });
    await click("PlanTodayCard", "onResume");
    await click("PlanTodayCard", "onCreateNew");
    assert.deepEqual(pushes, ["/rute", "/rute?baru=1"]);
  });

  it("Beranda shows no resumable plan for a finished draft", async () => {
    await render(getPage("app/(main)/beranda/page.tsx"));
    assert.equal(captures.get("PlanTodayCard")?.resumable, null);
  });

  it("route entry resumes an unfinished draft at its current step without replacing it", async () => {
    values.set(GUEST_STORAGE_KEY, JSON.stringify(envelope(draft({ currentStep: "customers", maxReachedStep: 2 }))));
    await render(getPage("app/(main)/rute/page.tsx"));
    assert.deepEqual(replaces, ["/rute/pelanggan"]);
    assert.equal(current().activeRouteDraft?.id, "mounted-draft");
    assert.equal(current().activeRouteDraft?.currentStep, "customers");
  });

  it("route entry with baru=1 replaces an unfinished draft with a fresh step 1 draft", async () => {
    values.set(GUEST_STORAGE_KEY, JSON.stringify(envelope(draft({ currentStep: "customers", maxReachedStep: 2 }))));
    Object.defineProperty(globalThis.window, "location", { configurable: true, value: { search: "?baru=1" } });
    await render(getPage("app/(main)/rute/page.tsx"));
    assert.deepEqual(replaces, ["/rute/titik-awal"]);
    assert.notEqual(current().activeRouteDraft?.id, "mounted-draft");
    assert.equal(current().activeRouteDraft?.currentStep, "start");
  });

  it("creation write failure and canonical replacement never navigate to phantom step 1", async () => {
    for (const failure of ["quota", "replacement"]) {
      if (page) { await React.act(async () => { root.render(null); }); }
      pushes = []; replaces = []; captures.clear();
      values.set(GUEST_STORAGE_KEY, JSON.stringify(envelope()));
      await render(getPage("app/(main)/beranda/page.tsx"));
      await click("PlanTodayCard", "onCreate");
      if (failure === "quota") failHistoryWrites = true;
      else beforeCreation = () => { values.set(GUEST_STORAGE_KEY, JSON.stringify(envelope(draft({ id: "other-plan" })))); };
      if (failure === "quota") {
        values.set(GUEST_STORAGE_KEY, JSON.stringify({ ...envelope(), history: [result] }));
      }
      await render(getPage("app/(main)/rute/page.tsx"));
      assert.deepEqual(pushes, ["/rute"]);
      assert.deepEqual(replaces, []);
      assert.ok(captures.get("ErrorState"));
      failHistoryWrites = false; beforeCreation = null;
    }
  });

  async function pendingOptimization() {
    sessionValues.clear();
    values.set(GUEST_STORAGE_KEY, JSON.stringify(envelope(draft({ currentStep: "confirm", maxReachedStep: 4 }))));
    let resolveResponse: (value: Response) => void = () => { throw new Error("Pending fetch belum dibuat."); };
    let signal: AbortSignal | null = null;
    let posts = 0;
    globalThis.fetch = async (_input, init) => {
      ++posts;
      signal = init?.signal ?? null;
      return new Promise<Response>((resolve) => { resolveResponse = resolve; });
    };
    await render(getPage("app/(main)/rute/konfirmasi/page.tsx"));
    const optimize = captures.get("RouteConfirmation")?.onOptimize as () => Promise<void>;
    assert.equal(typeof optimize, "function");
    let request: Promise<void> = Promise.resolve();
    await React.act(async () => { request = optimize(); });
    return {
      signal: () => signal,
      posts: () => posts,
      complete: async () => { await React.act(async () => { resolveResponse(new Response(JSON.stringify({ data: result }), { status: 200 })); await request; }); },
    };
  }

  it("probe and unrelated storage events retain a valid pending result without additional reads", async () => {
    const pending = await pendingOptimization();
    const before = reads;
    for (const key of ["__rutekunjungan_storage_test__", "unrelated-pref", "unrelated-pref"]) await emit(key);
    assert.equal(reads, before);
    assert.equal(pending.signal()?.aborted, false);
    await pending.complete();
    assert.equal(pending.posts(), 1);
    assert.deepEqual(pushes, ["/rute/hasil"]);
    assert.equal(current().activeRouteDraft?.currentStep, "result");
    assert.ok(sessionValues.get(ROUTE_RESULT_SNAPSHOT_KEY));
  });

  it("same-input guest metadata writes retain the token and use the latest persisted binding acknowledgement", async () => {
    const pending = await pendingOptimization();
    const beforeKey = getRouteDraftInputKey(current().activeRouteDraft!);
    const metadata = current();
    metadata.updatedAt = "2026-10-04T01:00:00.000Z";
    metadata.activeRouteDraft = { ...metadata.activeRouteDraft!, updatedAt: metadata.updatedAt };
    values.set(GUEST_STORAGE_KEY, JSON.stringify(metadata));
    await emit(GUEST_STORAGE_KEY);
    assert.equal(getRouteDraftInputKey(current().activeRouteDraft!), beforeKey);
    assert.equal(pending.signal()?.aborted, false);
    await pending.complete();
    assert.deepEqual(pushes, ["/rute/hasil"]);
    assert.equal(current().activeRouteDraft?.maxReachedStep, 5);
  });

  it("unmount aborts the pending request and rejects a late successful response", async () => {
    const pending = await pendingOptimization();
    await React.act(async () => { root.render(null); });
    assert.equal(pending.signal()?.aborted, true);
    await pending.complete();
    assert.equal(pushes.includes("/rute/hasil"), false);
    assert.equal(sessionValues.has(ROUTE_RESULT_SNAPSHOT_KEY), false);
    assert.equal(current().activeRouteDraft?.currentStep, "confirm");
  });

  it("changed canonical inputs, reset and guest-session replacement abort and reject late successful responses", async () => {
    for (const mutation of ["inputs", "reset", "guestId", "mode"]) {
      if (page) { await React.act(async () => { root.render(null); }); }
      pushes = []; replaces = []; values.set(MODE_STORAGE_KEY, "guest");
      const pending = await pendingOptimization();
      if (mutation === "reset") values.delete(GUEST_STORAGE_KEY);
      else if (mutation === "mode") values.set(MODE_STORAGE_KEY, "account");
      else {
        const changed = current();
        if (mutation === "guestId") changed.guestId = "replacement-guest";
        else changed.activeRouteDraft = { ...changed.activeRouteDraft!, selectedCustomerIds: ["c2"] };
        values.set(GUEST_STORAGE_KEY, JSON.stringify(changed));
      }
      await emit(mutation === "reset" ? null : mutation === "mode" ? MODE_STORAGE_KEY : GUEST_STORAGE_KEY);
      assert.equal(pending.signal()?.aborted, true);
      await pending.complete();
      assert.equal(pushes.includes("/rute/hasil"), false);
      assert.equal(sessionValues.has(ROUTE_RESULT_SNAPSHOT_KEY), false);
      assert.notEqual(current().activeRouteDraft?.currentStep, "result");
    }
  });
});
