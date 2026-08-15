import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createAccountProfileAdapter } from "@/lib/profile/client";
import { ProfileClientError } from "@/lib/profile/errors";
import type { UserProfile } from "@/types/domain";

const profile: UserProfile = {
  id: "user-a",
  fullName: "Pemilik UMKM",
  email: "owner@example.com",
  createdAt: "2026-08-11T00:00:00.000Z",
  updatedAt: "2026-08-11T00:00:00.000Z",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("account profile client", () => {
  it("reads a strictly parsed profile", async () => {
    const adapter = createAccountProfileAdapter(async (input, init) => {
      assert.equal(input, "/api/profile");
      assert.equal(init?.method, undefined);
      return jsonResponse({ data: profile });
    });
    assert.deepEqual(await adapter.read("user-a"), profile);
  });

  it("updates only the mutable full name", async () => {
    const updated = { ...profile, fullName: "Nama Baru" };
    const adapter = createAccountProfileAdapter(async (input, init) => {
      assert.equal(input, "/api/profile");
      assert.equal(init?.method, "PATCH");
      assert.deepEqual(JSON.parse(String(init?.body)), { fullName: "Nama Baru" });
      return jsonResponse({ data: updated });
    });
    assert.deepEqual(
      await adapter.update("user-a", { fullName: "Nama Baru" }),
      updated,
    );
  });

  it("rejects malformed and mismatched successful profiles", async () => {
    const malformed = createAccountProfileAdapter(async () =>
      jsonResponse({ data: { ...profile, updatedAt: "invalid" } }),
    );
    await assert.rejects(
      malformed.read("user-a"),
      (error: unknown) =>
        error instanceof ProfileClientError &&
        error.code === "INVALID_RESPONSE",
    );

    const mismatched = createAccountProfileAdapter(async () =>
      jsonResponse({ data: { ...profile, id: "user-b" } }),
    );
    await assert.rejects(
      mismatched.read("user-a"),
      (error: unknown) =>
        error instanceof ProfileClientError &&
        error.code === "INVALID_RESPONSE",
    );
  });

  it("preserves controlled 401 API errors", async () => {
    const adapter = createAccountProfileAdapter(async () =>
      jsonResponse(
        { error: { code: "UNAUTHORIZED", message: "Sesi tidak valid." } },
        401,
      ),
    );
    await assert.rejects(
      adapter.read("user-a"),
      (error: unknown) =>
        error instanceof ProfileClientError &&
        error.code === "API_ERROR" &&
        error.status === 401 &&
        error.apiCode === "UNAUTHORIZED",
    );
  });

  it("converts network failures into controlled errors", async () => {
    const adapter = createAccountProfileAdapter(async () => {
      throw new TypeError("socket details");
    });
    await assert.rejects(
      adapter.read("user-a"),
      (error: unknown) =>
        error instanceof ProfileClientError &&
        error.code === "NETWORK_ERROR" &&
        !error.message.includes("socket details"),
    );
  });
});
