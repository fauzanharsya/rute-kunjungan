import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  createAccountRouteHistoryAdapter,
  createGuestRouteHistoryAdapter,
  selectRouteHistoryAdapter,
  type RouteHistoryAdapter,
} from "@/lib/route-history/adapters";
import { RouteHistoryClientError } from "@/lib/route-history/errors";
import { createDefaultGuestEnvelope, GUEST_STORAGE_KEY } from "@/lib/guest/types";
import { createRouteResult, createRouteSummary } from "./route-history-test-fixtures";

const values = new Map<string, string>();
const storage: Storage = {
  get length() {
    return values.size;
  },
  clear: () => values.clear(),
  getItem: (key) => values.get(key) ?? null,
  key: (index) => [...values.keys()][index] ?? null,
  removeItem: (key) => {
    values.delete(key);
  },
  setItem: (key, value) => {
    values.set(key, value);
  },
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  values.clear();
  Object.defineProperty(globalThis, "localStorage", {
    value: storage,
    configurable: true,
  });
});

afterEach(() => {
  delete (globalThis as Record<string, unknown>).localStorage;
});

describe("route history adapter selection", () => {
  it("selects exactly the requested adapter without account fallback", () => {
    const guest = {} as RouteHistoryAdapter;
    const account = {} as RouteHistoryAdapter;
    assert.equal(selectRouteHistoryAdapter("guest", { guest, account }), guest);
    assert.equal(selectRouteHistoryAdapter("account", { guest, account }), account);
  });
});

describe("account route history adapter", () => {
  it("uses ownership-scoped list, detail, and delete endpoint shapes", async () => {
    const calls: Array<[RequestInfo | URL, RequestInit | undefined]> = [];
    const result = createRouteResult("route/a");
    const fetcher: typeof fetch = async (input, init) => {
      calls.push([input, init]);
      if (init?.method === "DELETE") return jsonResponse({ data: { id: "route/a" } });
      if (String(input).includes("route%2Fa")) return jsonResponse({ data: result });
      return jsonResponse({ data: [createRouteSummary()] });
    };
    const adapter = createAccountRouteHistoryAdapter(fetcher);

    assert.deepEqual(await adapter.list(), [createRouteSummary()]);
    assert.deepEqual(await adapter.getDetail("route/a"), result);
    await adapter.delete("route/a");

    assert.deepEqual(calls, [
      ["/api/routes/history", undefined],
      ["/api/routes/history/route%2Fa", undefined],
      ["/api/routes/history/route%2Fa", { method: "DELETE" }],
    ]);
  });

  it("rejects malformed summaries and malformed stop snapshots", async () => {
    const invalidSummary = createRouteSummary();
    const invalidDetail = createRouteResult();
    invalidDetail.orderedStops[0] = { ...invalidDetail.orderedStops[0]!, latitude: 100 };
    let call = 0;
    const adapter = createAccountRouteHistoryAdapter(async () => {
      call += 1;
      return call === 1
        ? jsonResponse({ data: [{ ...invalidSummary, totalDistanceMeters: "1200" }] })
        : jsonResponse({ data: invalidDetail });
    });

    await assert.rejects(adapter.list(), (error: unknown) =>
      error instanceof RouteHistoryClientError && error.code === "INVALID_RESPONSE");
    await assert.rejects(adapter.getDetail("route-1"), (error: unknown) =>
      error instanceof RouteHistoryClientError && error.code === "INVALID_RESPONSE");
  });

  it("preserves controlled ownership API failures and does not call guest storage", async () => {
    let storageReads = 0;
    const originalGetItem = storage.getItem.bind(storage);
    storage.getItem = (key) => {
      storageReads += 1;
      return originalGetItem(key);
    };
    const adapter = createAccountRouteHistoryAdapter(async () =>
      jsonResponse({ error: { code: "FORBIDDEN", message: "Bukan milik Anda.", details: { owner: false } } }, 403));

    await assert.rejects(adapter.getDetail("route-1"), (error: unknown) => {
      assert.ok(error instanceof RouteHistoryClientError);
      assert.equal(error.code, "API_ERROR");
      assert.equal(error.apiCode, "FORBIDDEN");
      assert.equal(error.status, 403);
      assert.equal(error.message, "Bukan milik Anda.");
      assert.deepEqual(error.details, { owner: false });
      return true;
    });
    assert.equal(storageReads, 0);
    storage.getItem = originalGetItem;
  });

  it("preserves HTTP error handling when an error response has no body", async () => {
    const adapter = createAccountRouteHistoryAdapter(async () =>
      new Response(null, { status: 403 }),
    );

    await assert.rejects(adapter.list(), (error: unknown) => {
      assert.ok(error instanceof RouteHistoryClientError);
      assert.equal(error.code, "API_ERROR");
      assert.equal(error.status, 403);
      assert.equal(error.message, "Permintaan riwayat gagal.");
      return true;
    });
  });

  it("controls network, invalid JSON, and mismatched delete responses", async () => {
    const network = createAccountRouteHistoryAdapter(async () => {
      throw new Error("offline");
    });
    await assert.rejects(network.list(), (error: unknown) =>
      error instanceof RouteHistoryClientError && error.code === "NETWORK_ERROR");

    const invalidJson = createAccountRouteHistoryAdapter(async () => new Response("not-json"));
    await assert.rejects(invalidJson.list(), (error: unknown) =>
      error instanceof RouteHistoryClientError && error.code === "INVALID_RESPONSE");

    const mismatch = createAccountRouteHistoryAdapter(async () => jsonResponse({ data: { id: "other" } }));
    await assert.rejects(mismatch.delete("route-1"), (error: unknown) =>
      error instanceof RouteHistoryClientError && error.code === "INVALID_RESPONSE");
  });
});

describe("guest route history adapter", () => {
  it("keeps existing list, detail, and delete semantics", async () => {
    const first = createRouteResult("route-1");
    const second = createRouteResult("route-2");
    const envelope = createDefaultGuestEnvelope(new Date("2026-08-11T00:00:00.000Z"));
    values.set(GUEST_STORAGE_KEY, JSON.stringify({ ...envelope, history: [second, first] }));
    const adapter = createGuestRouteHistoryAdapter();

    assert.deepEqual((await adapter.list()).map((entry) => entry.routePlanId), ["route-2", "route-1"]);
    assert.deepEqual(await adapter.getDetail("route-1"), first);
    await adapter.delete("route-2");
    assert.deepEqual((await adapter.list()).map((entry) => entry.routePlanId), ["route-1"]);
  });

  it("returns a controlled not-found error for missing guest detail", async () => {
    const envelope = createDefaultGuestEnvelope(new Date("2026-08-11T00:00:00.000Z"));
    values.set(GUEST_STORAGE_KEY, JSON.stringify(envelope));
    await assert.rejects(createGuestRouteHistoryAdapter().getDetail("missing"), (error: unknown) =>
      error instanceof RouteHistoryClientError && error.code === "NOT_FOUND" && error.status === 404);
  });
});
