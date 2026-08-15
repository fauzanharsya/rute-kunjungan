import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import type { User } from "@supabase/supabase-js";

let handleImportGuest: typeof import("../../app/api/auth/import-guest/route").handleImportGuest;

before(async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
  process.env.DATABASE_URL = "postgresql://localhost";
  process.env.DIRECT_URL = "postgresql://localhost";
  process.env.OSRM_BASE_URL = "http://localhost:5000";
  process.env.NOMINATIM_BASE_URL = "http://localhost:8080";
  ({ handleImportGuest } = await import("../../app/api/auth/import-guest/route"));
});

describe("POST /api/auth/import-guest identity binding", () => {
  it("rejects a requested identity that differs from the verified user", async () => {
    let importCalls = 0;
    const response = await handleImportGuest(
      new Request("http://localhost/api/auth/import-guest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedUserId: "user-b",
          envelope: {},
        }),
      }),
      {
        getAuthenticatedUser: async () =>
          ({
            id: "user-a",
            email: "a@example.com",
            user_metadata: {},
          }) as User,
        importGuestData: async () => {
          importCalls += 1;
          throw new Error("must not import");
        },
      },
    );

    assert.equal(response.status, 403);
    assert.deepEqual(await response.json(), {
      error: {
        code: "IMPORT_IDENTITY_MISMATCH",
        message: "Identitas tujuan impor tidak sesuai dengan sesi aktif.",
      },
    });
    assert.equal(importCalls, 0);
  });

  it("rejects actual body bytes above the limit despite a small content-length", async () => {
    let importCalls = 0;
    const response = await handleImportGuest(
      new Request("http://localhost/api/auth/import-guest", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": "1",
        },
        body: " ".repeat(2_000_001),
      }),
      {
        getAuthenticatedUser: async () =>
          ({
            id: "user-a",
            email: "a@example.com",
            user_metadata: {},
          }) as User,
        importGuestData: async () => {
          importCalls += 1;
          throw new Error("must not import");
        },
      },
    );

    assert.equal(response.status, 413);
    assert.deepEqual(await response.json(), {
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message: "Data tamu melebihi batas ukuran.",
      },
    });
    assert.equal(importCalls, 0);
  });
});
