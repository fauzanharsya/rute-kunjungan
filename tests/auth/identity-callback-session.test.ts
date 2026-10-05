import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { resolveAuthCallbackRedirect } from "@/lib/auth/callback";
import {
  getAuthIdentity,
  getFirstName,
  getHomeGreetingName,
} from "@/lib/auth/identity";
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

  it("uses the first name for an authenticated home greeting", () => {
    assert.equal(getFirstName("  Fauzan Aditya Harsya  "), "Fauzan");
    assert.equal(
      getHomeGreetingName({
        status: "authenticated",
        fullName: "Fauzan Aditya Harsya",
      }),
      "Fauzan",
    );
  });

  it("supports mononyms and safe home greeting fallbacks", () => {
    assert.equal(getFirstName("Sukarno"), "Sukarno");
    assert.equal(
      getHomeGreetingName({ status: "anonymous" }),
      "UMKM",
    );
    assert.equal(
      getHomeGreetingName({ status: "authenticated", fullName: "  " }),
      "Pengguna",
    );
    assert.equal(getHomeGreetingName({ status: "pending" }), "UMKM");
  });

  it("keeps guest and pending greetings generic even with a stale account name", () => {
    assert.equal(
      getHomeGreetingName({ status: "anonymous", fullName: "Fauzan Aditya Harsya" }),
      "UMKM",
    );
    assert.equal(
      getHomeGreetingName({ status: "pending", fullName: "Someone Else" }),
      "UMKM",
    );
  });

  it("treats non-string and empty names as unauthenticated-safe fallbacks", () => {
    for (const value of [undefined, null, 42, {}, []]) {
      assert.equal(getFirstName(value), null);
      assert.equal(
        getHomeGreetingName({ status: "authenticated", fullName: value }),
        "Pengguna",
      );
    }
  });

  it("splits the first token on unicode whitespace only", () => {
    assert.equal(getFirstName("Fauzan\u00A0Aditya\u2003Harsya"), "Fauzan");
    assert.equal(getFirstName("\uFEFFWarsana\u3000Wibisana"), "Warsana");
    assert.equal(getFirstName("  Whitespace\u00A0Trailing  "), "Whitespace");
  });

  it("retains a single 120-character token as data so CSS can ellipsize visually", () => {
    const longFirstToken = "W".repeat(120);
    assert.equal(getFirstName(longFirstToken), longFirstToken);
    assert.equal(
      getHomeGreetingName({ status: "authenticated", fullName: `${longFirstToken} Kedua` }),
      longFirstToken,
    );
    assert.equal(getFirstName("W".repeat(200)), "W".repeat(120));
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
