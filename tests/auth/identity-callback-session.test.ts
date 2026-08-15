import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { resolveAuthCallbackRedirect } from "@/lib/auth/callback";
import { getAuthIdentity } from "@/lib/auth/identity";
import {
  resolveMissingIdentityStatus,
  resolveSignedOutStatus,
} from "@/lib/auth/session-state";
import { prepareContinueAsGuest } from "@/lib/auth/guest-transition";
import { resolveReconcileIdentityStatus } from "@/components/auth/AuthSessionProvider";

describe("verified auth identity", () => {
  it("uses normalized Supabase metadata and auth user id", () => {
    const identity = getAuthIdentity({
      id: "e98cfe20-dda8-48a9-9422-42b635d2ab6b",
      email: "owner@example.com",
      user_metadata: { full_name: "  Pemilik UMKM  " },
    });
    assert.deepEqual(identity, {
      userId: "e98cfe20-dda8-48a9-9422-42b635d2ab6b",
      email: "owner@example.com",
      fullName: "Pemilik UMKM",
    });
  });

  it("falls back to the email local part", () => {
    const identity = getAuthIdentity({
      id: "user-id",
      email: "owner@example.com",
      user_metadata: {},
    });
    assert.equal(identity.fullName, "owner");
  });
});

describe("auth callback redirect", () => {
  it("accepts allowlisted internal routes", () => {
    assert.equal(
      resolveAuthCallbackRedirect("/pelanggan/123?from=auth#detail"),
      "/pelanggan/123?from=auth#detail",
    );
  });

  it("rejects external and ambiguous redirects", () => {
    assert.equal(resolveAuthCallbackRedirect("https://evil.test"), "/beranda");
    assert.equal(resolveAuthCallbackRedirect("//evil.test/path"), "/beranda");
    assert.equal(resolveAuthCallbackRedirect("/\\evil.test"), "/beranda");
    assert.equal(resolveAuthCallbackRedirect("/admin"), "/beranda");
  });
});

describe("auth session transitions", () => {
  it("fails closed when account identity disappears", () => {
    assert.equal(
      resolveMissingIdentityStatus({ accountExpected: true, accountIntent: false }),
      "expired",
    );
    assert.equal(
      resolveSignedOutStatus({
        previousStatus: "authenticated",
        explicit: false,
        accountIntent: false,
      }),
      "expired",
    );
  });

  it("enters anonymous only for an explicit transition or no account intent", () => {
    assert.equal(
      resolveSignedOutStatus({
        previousStatus: "authenticated",
        explicit: true,
        accountIntent: true,
      }),
      "anonymous",
    );
    assert.equal(
      resolveMissingIdentityStatus({ accountExpected: false, accountIntent: false }),
      "anonymous",
    );
  });

  it("continues as guest without sign-out when the session is already missing", async () => {
    let signOutCalls = 0;
    const result = await prepareContinueAsGuest({
      getSession: async () => ({ session: null, error: null }),
      signOut: async () => {
        signOutCalls += 1;
      },
    });
    assert.equal(result, "already_anonymous");
    assert.equal(signOutCalls, 0);
  });

  it("fails closed when user verification returns an error", () => {
    assert.equal(
      resolveReconcileIdentityStatus({
        userError: true,
        hasUser: false,
        accountExpected: false,
        accountIntent: false,
      }),
      "error",
    );
  });

  it("rejects continuing as guest when reading the session fails", async () => {
    let signOutCalls = 0;
    const sessionError = new Error("session read failed");
    await assert.rejects(
      prepareContinueAsGuest({
        getSession: async () => ({ session: null, error: sessionError }),
        signOut: async () => {
          signOutCalls += 1;
        },
      }),
      sessionError,
    );
    assert.equal(signOutCalls, 0);
  });
});
