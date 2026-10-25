import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import * as React from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  commitRouteDraftChange,
  createFreshDraft,
  useRouteDraft,
  type RouteDraftBinding,
  type RouteDraftPersistence,
  type UseRouteDraftReturn,
} from "@/hooks/use-route-draft";
import { readGuestEnvelope } from "@/lib/guest/store";
import { createDefaultGuestEnvelope, GUEST_STORAGE_KEY, GUEST_STORAGE_VERSION, type GuestEnvelope } from "@/lib/guest/types";
import { advanceRouteDraftStep, getRouteDraftInputKey, normalizeRouteDraft, visitRouteDraftStep, type RouteStepContext } from "@/lib/routes/step-navigation";
import type { LocationPoint, RoutePlanDraft } from "@/types/domain";

const date = "2026-10-03T00:00:00.000Z";
const point: LocationPoint = { label: "Kantor", address: "Jl. Merdeka", latitude: -6.2, longitude: 106.8, source: "map" };
const other: LocationPoint = { ...point, label: "Baru", longitude: 107 };
const context: RouteStepContext = { identityReady: true, customersReady: true, validCustomerIds: ["c1", "c2"], settingsReady: true, settingsValid: true };

function draft(overrides: Partial<RoutePlanDraft> = {}): RoutePlanDraft {
  return { id: "draft-1", currentStep: "start", maxReachedStep: 1, startPoint: point, selectedCustomerIds: ["c1"], endPoint: null, endPointMode: "same_as_start", updatedAt: date, ...overrides };
}
function envelope(activeRouteDraft: RoutePlanDraft | null): GuestEnvelope {
  return { ...createDefaultGuestEnvelope(new Date(date)), guestId: "guest-fixed", activeRouteDraft };
}
function binding(value: GuestEnvelope): RouteDraftBinding {
  return { draft: value.activeRouteDraft ? normalizeRouteDraft(value.activeRouteDraft) : null, guestId: value.guestId, guestCreatedAt: value.createdAt, versionMismatch: false };
}
function fixture(value = envelope(draft())) {
  let raw = JSON.stringify(value);
  let writes = 0;
  const io: RouteDraftPersistence = {
    read: () => ({ envelope: JSON.parse(raw) as GuestEnvelope, isNew: false }),
    write: (next) => { raw = JSON.stringify(next); ++writes; },
  };
  return { io, expected: binding(value), current: () => io.read().envelope, replace: (next: GuestEnvelope) => { raw = JSON.stringify(next); }, writes: () => writes };
}

describe("canonical draft persistence", () => {
  it("writes advance synchronously and verifies the canonical draft before reporting success", () => {
    const state = fixture();
    const result = commitRouteDraftChange(state.expected, (current) => advanceRouteDraftStep(current, "customers", context, date) ?? undefined, state.io);
    assert.equal(result.status, "written");
    assert.equal(state.current().activeRouteDraft?.currentStep, "customers");
    assert.equal(state.current().activeRouteDraft?.maxReachedStep, 2);
    assert.equal(state.writes(), 1);
  });

  it("blocked/pending access never writes navigation metadata", () => {
    const state = fixture();
    for (const change of [
      (current: RoutePlanDraft) => visitRouteDraftStep(current, "confirm", context, date) ?? undefined,
      (current: RoutePlanDraft) => advanceRouteDraftStep(current, "customers", { ...context, identityReady: false }, date) ?? undefined,
    ]) assert.equal(commitRouteDraftChange(state.expected, change, state.io).status, "blocked");
    assert.equal(state.writes(), 0);
  });

  it("rejects stale canonical cleared draft, replacement ID, changed inputs and changed guest session", () => {
    for (const replace of [
      envelope(null),
      envelope(draft({ id: "new-id" })),
      envelope(draft({ startPoint: other })),
      { ...envelope(draft()), guestId: "other-guest" },
      { ...envelope(draft()), createdAt: "2026-10-04T00:00:00.000Z" },
    ]) {
      const state = fixture();
      state.replace(replace);
      let changed = false;
      const result = commitRouteDraftChange(state.expected, (current) => { changed = true; return current; }, state.io);
      assert.equal(result.status, "stale");
      assert.equal(changed, false);
      assert.equal(state.writes(), 0);
      assert.deepEqual(state.current(), replace);
    }
  });

  it("uses canonical metadata and preserves highest reach even when a change drops optional metadata", () => {
    const state = fixture(envelope(draft({ currentStep: "end", maxReachedStep: 3 })));
    const back = commitRouteDraftChange(state.expected, (current) => ({ ...current, currentStep: "start", maxReachedStep: undefined, startPoint: other }), state.io);
    assert.equal(back.status, "written");
    assert.equal(back.binding.draft?.maxReachedStep, 3);
    assert.equal(back.binding.draft?.currentStep, "start");
  });

  it("preserves legacy unknown serializer fields and keeps the envelope version unchanged", () => {
    const legacy = { ...draft({ currentStep: "end" }), futureDraftField: { note: "keep" } };
    delete legacy.maxReachedStep;
    const original = { ...envelope(legacy), futureEnvelopeField: "keep" };
    const state = fixture(original);
    const result = commitRouteDraftChange(state.expected, (current) => visitRouteDraftStep(current, "start", context, date) ?? undefined, state.io);
    assert.equal(result.status, "written");
    const saved = state.current() as GuestEnvelope & { futureEnvelopeField: string; activeRouteDraft: RoutePlanDraft & { futureDraftField: { note: string } } };
    assert.equal(saved.version, GUEST_STORAGE_VERSION);
    assert.equal(saved.futureEnvelopeField, "keep");
    assert.deepEqual(saved.activeRouteDraft.futureDraftField, { note: "keep" });
    assert.equal(saved.activeRouteDraft.maxReachedStep, 3);
  });

  it("does not report persisted success on write failure or readback replacement", () => {
    const state = fixture();
    assert.throws(() => commitRouteDraftChange(state.expected, (current) => ({ ...current, currentStep: "customers" }), { ...state.io, write: () => { throw new Error("Quota"); } }), /Quota/);
    assert.equal(state.writes(), 0);
    const io = { ...state.io, write: (next: GuestEnvelope) => state.replace({ ...next, activeRouteDraft: draft({ id: "other-write" }) }) };
    assert.equal(commitRouteDraftChange(state.expected, (current) => ({ ...current, currentStep: "customers" }), io).status, "stale");
  });

  it("terminal draft rejects every non-clear write and clear remains supported", () => {
    const state = fixture(envelope(draft({ currentStep: "result", maxReachedStep: 5 })));
    assert.equal(commitRouteDraftChange(state.expected, (current) => ({ ...current, startPoint: other }), state.io).status, "blocked");
    assert.equal(state.writes(), 0);
    assert.equal(commitRouteDraftChange(state.expected, () => null, state.io).status, "written");
    assert.equal(state.current().activeRouteDraft, null);
  });

  it("unsupported guest envelope versions fail closed without migration or overwrite", () => {
    const state = fixture();
    const old = { ...state.current(), version: 0 };
    const io = { ...state.io, read: () => ({ envelope: old, isNew: false, versionMismatch: { storedVersion: 0, latestVersion: GUEST_STORAGE_VERSION } }) };
    const result = commitRouteDraftChange(state.expected, () => null, io);
    assert.equal(result.status, "stale");
    assert.equal(result.binding.versionMismatch, true);
    assert.equal(state.writes(), 0);
  });
});

class HostNode {
  readonly nodeType = 1;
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
class HostDocument {
  readonly nodeType = 9;
  readonly documentElement = new HostNode(this, "html");
  readonly activeElement = null;
  defaultView: object | null = null;
  createElement(tag: string) { return new HostNode(this, tag); }
  addEventListener(): void {}
  removeEventListener(): void {}
}

describe("mounted draft hook persistence", () => {
  const values = new Map<string, string>();
  const listeners = new Set<(event: StorageEvent) => void>();
  let root: Root;
  let api: UseRouteDraftReturn;
  let writes = 0;
  let failWrites = false;
  let failGuestReadsRemaining = 0;
  let failReadbackAfterClear = false;
  let replaceAfterClear: GuestEnvelope | null = null;
  const storage: Storage = {
    get length() { return values.size; },
    clear: () => values.clear(),
    getItem: (key) => {
      if (key === GUEST_STORAGE_KEY && failGuestReadsRemaining > 0) {
        failGuestReadsRemaining -= 1;
        throw new Error("Readback unavailable");
      }
      return values.get(key) ?? null;
    },
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => { values.delete(key); },
    setItem: (key, value) => {
      if (key === GUEST_STORAGE_KEY) {
        if (failWrites) throw Object.assign(new Error("Quota"), { name: "QuotaExceededError" });
        ++writes;
      }
      values.set(key, value);
      if (key === GUEST_STORAGE_KEY && (failReadbackAfterClear || replaceAfterClear) && (JSON.parse(value) as GuestEnvelope).activeRouteDraft === null) {
        if (failReadbackAfterClear) {
          failReadbackAfterClear = false;
          failGuestReadsRemaining = 2;
        }
        if (replaceAfterClear) {
          values.set(key, JSON.stringify(replaceAfterClear));
          replaceAfterClear = null;
        }
      }
    },
  };
  function Probe() {
    const value = useRouteDraft();
    React.useLayoutEffect(() => { api = value; });
    return React.createElement("output", null, JSON.stringify(value.draft));
  }
  async function mount(value?: GuestEnvelope) {
    if (value) values.set(GUEST_STORAGE_KEY, JSON.stringify(value));
    await React.act(async () => { root.render(React.createElement(Probe)); });
    assert.equal(api.loading, false);
  }
  const canonical = () => readGuestEnvelope().envelope.activeRouteDraft;
  beforeEach(() => {
    values.clear();
    listeners.clear();
    writes = 0;
    failWrites = false;
    failGuestReadsRemaining = 0;
    failReadbackAfterClear = false;
    replaceAfterClear = null;
    const document = new HostDocument();
    const window = {
      document, HTMLElement: HostNode, HTMLIFrameElement: class {},
      addEventListener: (type: string, callback: (event: StorageEvent) => void) => { if (type === "storage") listeners.add(callback); },
      removeEventListener: (type: string, callback: (event: StorageEvent) => void) => { if (type === "storage") listeners.delete(callback); },
    };
    document.defaultView = window;
    for (const [key, value] of Object.entries({ window, document, localStorage: storage, IS_REACT_ACT_ENVIRONMENT: true })) Object.defineProperty(globalThis, key, { configurable: true, value });
    root = createRoot(document.createElement("div") as unknown as HTMLElement);
  });
  afterEach(async () => {
    await React.act(async () => { root.unmount(); });
    for (const key of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, key);
  });

  it("normalizes legacy draft in hook output without inferring confirmation from filled inputs", async () => {
    const legacy = draft({ currentStep: "end" });
    delete legacy.maxReachedStep;
    await mount(envelope(legacy));
    assert.equal(api.draft?.maxReachedStep, 3);
    assert.equal(writes, 0);
  });

  it("initial-loading clear returns false without deleting a canonical terminal draft; ready clear acknowledges persistence", async () => {
    const terminal = envelope(draft({ currentStep: "result", maxReachedStep: 5 }));
    values.set(GUEST_STORAGE_KEY, JSON.stringify(terminal));
    let earlyAck: boolean | undefined;
    function InitialClearProbe() {
      const value = useRouteDraft();
      React.useLayoutEffect(() => {
        api = value;
        if (value.loading) {
          earlyAck = value.clearDraft();
          assert.equal(canonical()?.currentStep, "result");
          assert.equal(writes, 0);
        }
      });
      return React.createElement("output", null, JSON.stringify(value.draft));
    }
    await React.act(async () => { root.render(React.createElement(InitialClearProbe)); });
    assert.equal(earlyAck, false);
    assert.equal(api.loading, false);
    assert.equal(api.draft?.currentStep, "result");
    assert.equal(writes, 0);
    await React.act(async () => {
      assert.equal(api.clearDraft(), true);
      assert.equal(canonical(), null);
    });
    assert.equal(api.draft, null);
    assert.equal(api.error, null);
    assert.equal(writes, 1);
  });

  it("clear rejects a canonical replacement ID and keeps the replacement intact", async () => {
    await mount(envelope(draft({ currentStep: "result", maxReachedStep: 5 })));
    const replaced = envelope(draft({ id: "replacement-draft" }));
    values.set(GUEST_STORAGE_KEY, JSON.stringify(replaced));
    await React.act(async () => { assert.equal(api.clearDraft(), false); });
    assert.equal(canonical()?.id, "replacement-draft");
    assert.equal(api.draft?.id, "replacement-draft");
    assert.equal(writes, 0);
    assert.ok(api.error);
  });

  it("clear write failure returns false and publishes an error without acknowledging finalization", async () => {
    await mount(envelope(draft({ currentStep: "result", maxReachedStep: 5 })));
    failWrites = true;
    let finalized = false;
    await React.act(async () => { if (api.clearDraft()) finalized = true; });
    assert.equal(finalized, false);
    assert.equal(canonical()?.currentStep, "result");
    assert.equal(api.draft?.currentStep, "result");
    assert.equal(writes, 0);
    assert.ok(api.error);
    failWrites = false;
    await React.act(async () => { assert.equal(api.clearDraft(), true); });
    assert.equal(canonical(), null);
    assert.equal(api.error, null);
  });

  it("clear readback failure returns false; a same-session already-empty retry can acknowledge safely", async () => {
    await mount(envelope(draft({ currentStep: "result", maxReachedStep: 5 })));
    failReadbackAfterClear = true;
    await React.act(async () => { assert.equal(api.clearDraft(), false); });
    assert.equal(canonical(), null);
    assert.equal(api.draft?.currentStep, "result");
    assert.ok(api.error);
    const afterWrite = writes;
    await React.act(async () => { assert.equal(api.clearDraft(), true); });
    assert.equal(api.draft, null);
    assert.equal(api.error, null);
    assert.equal(writes, afterWrite);
  });

  it("clear does not acknowledge readback replacement and does not erase the newer draft", async () => {
    await mount(envelope(draft({ currentStep: "result", maxReachedStep: 5 })));
    replaceAfterClear = envelope(draft({ id: "readback-replacement" }));
    await React.act(async () => { assert.equal(api.clearDraft(), false); });
    assert.equal(canonical()?.id, "readback-replacement");
    assert.equal(api.draft?.id, "readback-replacement");
    assert.equal(writes, 1);
    assert.ok(api.error);
  });

  it("repeated clear only acknowledges an empty canonical draft in the same bound session and never resurrects old data", async () => {
    await mount(envelope(draft({ currentStep: "result", maxReachedStep: 5 })));
    const old = api;
    await React.act(async () => { assert.equal(api.clearDraft(), true); });
    const afterClear = writes;
    await React.act(async () => { assert.equal(api.clearDraft(), true); });
    assert.equal(writes, afterClear);
    await React.act(async () => {
      assert.equal(old.clearDraft(), false);
      old.persist();
      old.setStartPoint(other);
    });
    assert.equal(canonical(), null);
    assert.equal(writes, afterClear);
    values.set(GUEST_STORAGE_KEY, JSON.stringify({ ...envelope(null), guestId: "different-session" }));
    await React.act(async () => { assert.equal(api.clearDraft(), false); });
    assert.equal(writes, afterClear);
    assert.equal(api.draft, null);
    assert.ok(api.error);
  });

  it("new draft persists explicit reach 1 before publishing state", async () => {
    await mount();
    await React.act(async () => {
      api.startNewDraft();
      assert.equal(canonical()?.currentStep, "start");
      assert.equal(canonical()?.maxReachedStep, 1);
    });
    assert.equal(api.draft?.maxReachedStep, 1);
    assert.equal(createFreshDraft().maxReachedStep, 1);
  });

  it("input setters do not advance, and same-turn advance persists new canonical inputs before caller push", async () => {
    await mount(envelope(draft()));
    let pushed = false;
    await React.act(async () => {
      const sameTurn = api;
      sameTurn.setStartPoint(other);
      sameTurn.setSelectedCustomerIds(["c2"]);
      sameTurn.setEndPoint(point);
      sameTurn.setEndPointMode("different_location");
      assert.equal(canonical()?.currentStep, "start");
      assert.equal(canonical()?.maxReachedStep, 1);
      if (sameTurn.advanceToStep("customers", context)) {
        assert.equal(canonical()?.currentStep, "customers");
        assert.equal(canonical()?.maxReachedStep, 2);
        assert.deepEqual(canonical()?.startPoint, other);
        assert.deepEqual(canonical()?.selectedCustomerIds, ["c2"]);
        pushed = true;
      }
    });
    assert.equal(pushed, true);
    assert.equal(api.draft?.currentStep, "customers");
  });

  it("write failure returns false so caller cannot push, and unpersisted progress never appears in state", async () => {
    await mount(envelope(draft()));
    failWrites = true;
    let pushed = false;
    await React.act(async () => {
      if (api.advanceToStep("customers", context)) pushed = true;
    });
    assert.equal(pushed, false);
    assert.equal(api.draft?.currentStep, "start");
    assert.equal(api.draft?.maxReachedStep, 1);
    assert.equal(canonical()?.currentStep, "start");
    assert.equal(writes, 0);
    assert.ok(api.error);
  });

  it("clear and replace invalidate captured callbacks so they cannot resurrect an old draft", async () => {
    await mount(envelope(draft()));
    const old = api;
    await React.act(async () => { assert.equal(api.clearDraft(), true); });
    const afterClear = writes;
    await React.act(async () => {
      old.setStartPoint(other);
      old.setSelectedCustomerIds(["c2"]);
      old.persist();
      old.startNewDraft();
      assert.equal(old.advanceToStep("customers", context), false);
    });
    assert.equal(canonical(), null);
    assert.equal(writes, afterClear);
    await React.act(async () => { api.startNewDraft(); });
    const currentId = api.draft!.id;
    const afterReplace = writes;
    await React.act(async () => {
      assert.equal(old.clearDraft(), false);
      old.persist();
      assert.equal(old.markResultReady(getRouteDraftInputKey(draft())), false);
    });
    assert.equal(canonical()?.id, currentId);
    assert.equal(writes, afterReplace);
  });

  it("unsignalled canonical input replacement is detected before writing or marking an old result", async () => {
    await mount(envelope(draft()));
    const old = api;
    const originalKey = getRouteDraftInputKey(api.draft!);
    values.set(GUEST_STORAGE_KEY, JSON.stringify(envelope(draft({ startPoint: other }))));
    await React.act(async () => { assert.equal(old.markResultReady(originalKey), false); });
    assert.equal(writes, 0);
    assert.deepEqual(api.draft?.startPoint, other);
    await React.act(async () => { old.setSelectedCustomerIds(["c2"]); });
    assert.equal(writes, 0);
    assert.deepEqual(canonical()?.selectedCustomerIds, ["c1"]);
  });

  it("unsignalled cleared/replaced canonical ID cannot be rewritten by an old mounted callback", async () => {
    await mount(envelope(draft()));
    const old = api;
    values.set(GUEST_STORAGE_KEY, JSON.stringify(envelope(null)));
    await React.act(async () => { assert.equal(old.advanceToStep("customers", context), false); });
    assert.equal(canonical(), null);
    assert.equal(writes, 0);
    values.set(GUEST_STORAGE_KEY, JSON.stringify(envelope(draft({ id: "foreign-draft" }))));
    await React.act(async () => { old.persist(); old.clearDraft(); old.setStartPoint(other); });
    assert.equal(canonical()?.id, "foreign-draft");
    assert.equal(writes, 0);
  });

  it("new-draft write failure keeps canonical state and stale creation reports recovery rather than a phantom draft", async () => {
    await mount(envelope(draft()));
    failWrites = true;
    await React.act(async () => { api.startNewDraft(); });
    assert.equal(api.draft?.id, "draft-1");
    assert.equal(canonical()?.id, "draft-1");
    assert.equal(writes, 0);
    assert.ok(api.error);
    failWrites = false;
    values.set(GUEST_STORAGE_KEY, JSON.stringify(envelope(null)));
    await React.act(async () => { api.startNewDraft(); });
    assert.equal(api.draft, null);
    assert.equal(canonical(), null);
    assert.equal(writes, 0);
    assert.match(api.error!, /Rencana telah berubah/);
  });

  it("visits keep highest progress; input invalidation keeps it; legacy goToStep cannot mark result", async () => {
    await mount(envelope(draft({ currentStep: "end", maxReachedStep: 3 })));
    await React.act(async () => {
      assert.equal(api.visitStep("start", context), true);
      assert.equal(canonical()?.maxReachedStep, 3);
      api.setSelectedCustomerIds([]);
      assert.equal(canonical()?.currentStep, "start");
      assert.equal(canonical()?.maxReachedStep, 3);
      assert.equal(api.visitStep("end", context), false);
      api.goToStep("result");
      assert.equal(canonical()?.currentStep, "start");
    });
  });

  it("marking expected success persists terminal 5, makes all edits/navigation readonly and allows the existing clear", async () => {
    await mount(envelope(draft({ currentStep: "confirm", maxReachedStep: 4 })));
    const key = getRouteDraftInputKey(api.draft!);
    await React.act(async () => { assert.equal(api.markResultReady(key), true); });
    assert.equal(canonical()?.currentStep, "result");
    assert.equal(canonical()?.maxReachedStep, 5);
    const before = writes;
    await React.act(async () => {
      assert.equal(api.markResultReady(key), false);
      assert.equal(api.visitStep("start", context), false);
      assert.equal(api.advanceToStep("confirm", context), false);
      api.setStartPoint(other);
      api.setSelectedCustomerIds([]);
      api.setEndPoint(other);
      api.setEndPointMode("different_location");
      api.goToStep("start");
      api.persist();
    });
    assert.equal(writes, before);
    assert.equal(canonical()?.currentStep, "result");
    await React.act(async () => { assert.equal(api.clearDraft(), true); });
    assert.equal(canonical(), null);
  });

  it("restoreInputs puts edit snapshot inputs back without moving the confirm step", async () => {
    await mount(envelope(draft({ currentStep: "confirm", maxReachedStep: 4, selectedCustomerIds: ["c1", "c2"] })));
    const snapshot = { startPoint: point, selectedCustomerIds: ["c1", "c2"], endPoint: null, endPointMode: "same_as_start" as const };
    await React.act(async () => {
      api.setStartPoint(other);
      api.setSelectedCustomerIds(["c2"]);
      api.setEndPointMode("different_location");
      api.setEndPoint(other);
    });
    assert.deepEqual(canonical()?.startPoint, other);
    await React.act(async () => { assert.equal(api.restoreInputs(snapshot), true); });
    assert.deepEqual(canonical()?.startPoint, point);
    assert.deepEqual(canonical()?.selectedCustomerIds, ["c1", "c2"]);
    assert.equal(canonical()?.endPoint, null);
    assert.equal(canonical()?.endPointMode, "same_as_start");
    assert.equal(canonical()?.currentStep, "confirm");
    assert.equal(canonical()?.maxReachedStep, 4);
  });

  it("restoreInputs is rejected for a terminal draft", async () => {
    await mount(envelope(draft({ currentStep: "result", maxReachedStep: 5 })));
    const before = writes;
    await React.act(async () => {
      assert.equal(api.restoreInputs({ startPoint: other, selectedCustomerIds: [], endPoint: null, endPointMode: "same_as_start" }), false);
    });
    assert.equal(writes, before);
    assert.deepEqual(canonical()?.startPoint, point);
  });

  it("foreign storage clear updates mounted state and invalidates old callbacks", async () => {
    await mount(envelope(draft()));
    const old = api;
    await React.act(async () => {
      values.delete(GUEST_STORAGE_KEY);
      for (const listener of listeners) listener({ key: GUEST_STORAGE_KEY } as StorageEvent);
    });
    assert.equal(api.draft, null);
    await React.act(async () => { old.persist(); assert.equal(old.advanceToStep("customers", context), false); });
    assert.equal(values.get(GUEST_STORAGE_KEY), undefined);
  });
});
