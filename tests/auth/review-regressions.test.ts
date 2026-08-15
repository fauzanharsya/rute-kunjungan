import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { refreshSessionAfterAuthentication } from "@/lib/auth/form-flow";
import {
  finalizeCommittedGuestImportLocally,
} from "@/lib/auth/import-guest-client";
import { getAuthIdentity } from "@/lib/auth/identity";
import {
  persistGuestModeBestEffort,
} from "@/lib/auth/guest-transition";
import { settleProxyAuthClaims } from "@/lib/auth/proxy-auth";
import { verifyCurrentAuthUser } from "@/lib/auth/user-verification";

describe("reviewed auth regressions", () => {
  it("separates post-auth session refresh failure from credential failure", async () => {
    const result = await refreshSessionAfterAuthentication(async () => {
      throw new Error("refresh unavailable");
    });
    assert.deepEqual(result, {
      ok: false,
      message:
        "Autentikasi berhasil, tetapi sesi akun belum dapat dimuat. Silakan coba lagi.",
    });
    assert.equal(result.message.includes("kata sandi"), false);
    assert.equal(result.message.includes("Pendaftaran belum berhasil"), false);
  });

  it("accepts auth identities without user metadata", () => {
    assert.deepEqual(
      getAuthIdentity({ id: "user-a", email: "owner@example.com" }),
      {
        userId: "user-a",
        email: "owner@example.com",
        fullName: "owner",
      },
    );
  });

  it("contains rejected proxy claim refreshes", async () => {
    const sentinel = "claims-secret";
    const result = await settleProxyAuthClaims(async () => {
      throw new Error(sentinel);
    });
    assert.equal(result, "unavailable");
  });

  it("keeps a committed server import successful when its local marker fails", () => {
    const result = finalizeCommittedGuestImportLocally("user-a", () => {
      throw new Error("local storage unavailable");
    });
    assert.equal(result, "local-record-unavailable");
  });

  it("does not turn completed guest transitions into failures when mode persistence fails", () => {
    const completedSteps = ["session-ended"];
    const result = persistGuestModeBestEffort(() => {
      throw new Error("storage unavailable");
    });
    completedSteps.push("anonymous-state-published");
    assert.equal(result, "unavailable");
    assert.deepEqual(completedSteps, [
      "session-ended",
      "anonymous-state-published",
    ]);
  });

  it("converts rejected getUser calls into fail-closed verification results", async () => {
    const result = await verifyCurrentAuthUser(async () => {
      throw new Error("network details");
    });
    assert.deepEqual(result, { user: null, failed: true });
  });
});
