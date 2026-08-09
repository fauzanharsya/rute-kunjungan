import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createAccountSavedAddressAdapter,
  SavedAddressClientError,
  selectSavedAddressAdapter,
  type SavedAddressAdapter,
} from "@/lib/saved-addresses/client";
import type { AddressInput } from "@/lib/validation/domain";
import type { SavedAddress } from "@/types/domain";

const input: AddressInput = {
  label: "Gudang",
  category: "Gudang",
  address: "Jl. Industri",
  latitude: -6.2,
  longitude: 106.8,
};

const accountAddress: SavedAddress = {
  id: "2c83818b-3346-4a65-8a48-f85a247e4042",
  userId: "21c302a1-7ce5-47fc-9c05-3b22454691c0",
  ...input,
  createdAt: "2026-08-09T00:00:00.000Z",
  updatedAt: "2026-08-09T00:00:00.000Z",
};

function createAdapter(marker: string, calls: string[]): SavedAddressAdapter {
  const address = { ...accountAddress, id: marker };
  return {
    list: async () => {
      calls.push(`${marker}:list`);
      return [address];
    },
    add: async () => {
      calls.push(`${marker}:add`);
      return address;
    },
    update: async () => {
      calls.push(`${marker}:update`);
      return address;
    },
    delete: async () => {
      calls.push(`${marker}:delete`);
      return address;
    },
  };
}

describe("saved address adapter selection", () => {
  it("selects guest without invoking or falling back to account", async () => {
    const calls: string[] = [];
    const guest = createAdapter("guest", calls);
    const account = createAdapter("account", calls);
    const selected = selectSavedAddressAdapter("guest", { guest, account });

    assert.strictEqual(selected, guest);
    await selected.list();
    assert.deepEqual(calls, ["guest:list"]);
  });

  it("selects account without invoking or falling back to guest", async () => {
    const calls: string[] = [];
    const guest = createAdapter("guest", calls);
    const account = createAdapter("account", calls);
    const selected = selectSavedAddressAdapter("account", { guest, account });

    assert.strictEqual(selected, account);
    await selected.add(input);
    assert.deepEqual(calls, ["account:add"]);
  });
});

describe("account saved address adapter", () => {
  it("strictly parses successful API data", async () => {
    const fetcher: typeof fetch = async () =>
      new Response(JSON.stringify({ data: [accountAddress] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    const adapter = createAccountSavedAddressAdapter(fetcher);

    assert.deepEqual(await adapter.list(), [accountAddress]);
  });

  it("preserves API validation and unauthorized failures", async () => {
    const fetcher: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          error: {
            code: "UNAUTHORIZED",
            message: "Sesi tidak valid.",
            details: [{ field: "session", message: "Masuk kembali." }],
          },
        }),
        {
          status: 401,
          headers: { "Content-Type": "application/json" },
        },
      );
    const adapter = createAccountSavedAddressAdapter(fetcher);

    await assert.rejects(
      () => adapter.add(input),
      (error: unknown) =>
        error instanceof SavedAddressClientError &&
        error.code === "API_ERROR" &&
        error.apiCode === "UNAUTHORIZED" &&
        error.status === 401 &&
        Array.isArray(error.details),
    );
  });

  it("preserves API validation details without local fallback", async () => {
    const fetcher: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          error: {
            code: "VALIDATION_ERROR",
            message: "Input tidak valid.",
            details: [{ field: "label", message: "label wajib diisi." }],
          },
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    const adapter = createAccountSavedAddressAdapter(fetcher);

    await assert.rejects(
      () => adapter.add({ ...input, label: "" }),
      (error: unknown) =>
        error instanceof SavedAddressClientError &&
        error.apiCode === "VALIDATION_ERROR" &&
        error.status === 400 &&
        Array.isArray(error.details) &&
        error.details[0]?.field === "label",
    );
  });

  it("rejects malformed successful payloads", async () => {
    const fetcher: typeof fetch = async () =>
      new Response(JSON.stringify({ data: [{ ...accountAddress, userId: null }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    const adapter = createAccountSavedAddressAdapter(fetcher);

    await assert.rejects(
      () => adapter.list(),
      (error: unknown) =>
        error instanceof SavedAddressClientError &&
        error.code === "INVALID_RESPONSE",
    );
  });

  it("rejects non-finite coordinates returned by the account API", async () => {
    const fetcher: typeof fetch = async () =>
      ({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            { ...accountAddress, latitude: Number.POSITIVE_INFINITY },
          ],
        }),
      }) as Response;
    const adapter = createAccountSavedAddressAdapter(fetcher);

    await assert.rejects(
      () => adapter.list(),
      (error: unknown) =>
        error instanceof SavedAddressClientError &&
        error.code === "INVALID_RESPONSE",
    );
  });

  it("propagates network failures without using another adapter", async () => {
    const networkError = new TypeError("network unavailable");
    const fetcher: typeof fetch = async () => {
      throw networkError;
    };
    const adapter = createAccountSavedAddressAdapter(fetcher);

    await assert.rejects(() => adapter.delete(accountAddress.id), networkError);
  });

  it("uses the existing API routes and sends typed mutation bodies", async () => {
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    const fetcher: typeof fetch = async (url, init) => {
      requests.push({ url: String(url), init });
      return new Response(JSON.stringify({ data: accountAddress }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const adapter = createAccountSavedAddressAdapter(fetcher);

    await adapter.add(input);
    await adapter.update(accountAddress.id, input);
    await adapter.delete(accountAddress.id);

    assert.equal(requests[0]?.url, "/api/addresses");
    assert.equal(requests[0]?.init?.method, "POST");
    assert.equal(requests[0]?.init?.body, JSON.stringify(input));
    assert.equal(
      requests[1]?.url,
      `/api/addresses/${accountAddress.id}`,
    );
    assert.equal(requests[1]?.init?.method, "PATCH");
    assert.equal(requests[2]?.init?.method, "DELETE");
  });
});
