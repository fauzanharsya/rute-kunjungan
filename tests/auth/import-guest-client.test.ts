import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  GuestImportClientError,
  importGuestEnvelope,
} from "@/lib/auth/import-guest-client";
import type { GuestImportResult } from "@/lib/auth/import-guest-contract";
import { createDefaultGuestEnvelope } from "@/lib/guest/types";

const committedResult: GuestImportResult = {
  guestId: "guest_source",
  fingerprint: "a".repeat(64),
  importedCustomers: 1,
  importedSavedAddresses: 1,
  importedHistoryEntries: 1,
  settingsOutcome: "imported",
  customerIdMap: {
    cust_source: "11111111-1111-4111-8111-111111111111",
  },
  importedAt: "2026-08-10T10:00:00.000Z",
  alreadyImported: false,
};

function responseFetcher(body: unknown, status = 200): typeof fetch {
  return async () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
}

describe("guest import client", () => {
  it("parses a successful import response", async () => {
    const result = await importGuestEnvelope(
      "user-a",
      createDefaultGuestEnvelope(),
      responseFetcher({ data: committedResult }),
    );
    assert.deepEqual(result, committedResult);
  });

  it("preserves a 409 import conflict", async () => {
    await assert.rejects(
      importGuestEnvelope(
        "user-a",
        createDefaultGuestEnvelope(),
        responseFetcher(
          {
            error: {
              code: "IMPORT_CONFLICT",
              message: "Data tamu sudah pernah diimpor.",
            },
          },
          409,
        ),
      ),
      (error: unknown) =>
        error instanceof GuestImportClientError &&
        error.status === 409 &&
        error.code === "IMPORT_CONFLICT",
    );
  });

  it("rejects a malformed successful response", async () => {
    await assert.rejects(
      importGuestEnvelope(
        "user-a",
        createDefaultGuestEnvelope(),
        responseFetcher({ data: { imported: true } }),
      ),
      (error: unknown) =>
        error instanceof GuestImportClientError &&
        error.code === "INVALID_RESPONSE",
    );
  });

  it("binds the request to the expected user identity", async () => {
    let requestBody: unknown;
    const fetcher: typeof fetch = async (_input, init) => {
      requestBody = JSON.parse(String(init?.body));
      return new Response(JSON.stringify({ data: committedResult }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const envelope = createDefaultGuestEnvelope();
    await importGuestEnvelope("user-a", envelope, fetcher);
    assert.deepEqual(requestBody, { expectedUserId: "user-a", envelope });
  });

  it("parses an identity mismatch response", async () => {
    await assert.rejects(
      importGuestEnvelope(
        "user-a",
        createDefaultGuestEnvelope(),
        responseFetcher(
          {
            error: {
              code: "IMPORT_IDENTITY_MISMATCH",
              message: "Identitas tujuan impor tidak sesuai dengan sesi aktif.",
            },
          },
          403,
        ),
      ),
      (error: unknown) =>
        error instanceof GuestImportClientError &&
        error.status === 403 &&
        error.code === "IMPORT_IDENTITY_MISMATCH",
    );
  });
});
