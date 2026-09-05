import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  completePasswordRecovery,
  requestPasswordReset,
  updateRecoveredPassword,
} from "@/lib/auth/client";
import {
  PASSWORD_RECOVERY_MIN_LENGTH,
  buildPasswordRecoveryRedirectUrl,
  sanitizePasswordRecoveryError,
  validatePasswordRecoveryEmail,
  validateRecoveredPassword,
} from "@/lib/auth/password-recovery";

describe("password recovery validation", () => {
  it("normalizes valid email and rejects missing or malformed email", () => {
    assert.deepEqual(validatePasswordRecoveryEmail("  owner@example.com  "), {
      ok: true,
      value: { email: "owner@example.com" },
    });
    assert.equal(validatePasswordRecoveryEmail("   ").ok, false);
    assert.equal(validatePasswordRecoveryEmail("not-an-email").ok, false);
  });

  it("uses the existing minimum and requires matching confirmation", () => {
    assert.equal(PASSWORD_RECOVERY_MIN_LENGTH, 8);
    assert.equal(
      validateRecoveredPassword({
        password: "short",
        confirmPassword: "short",
      }).ok,
      false,
    );
    assert.equal(
      validateRecoveredPassword({
        password: "new-password",
        confirmPassword: "another-password",
      }).ok,
      false,
    );
    assert.deepEqual(
      validateRecoveredPassword({
        password: "new-password",
        confirmPassword: "new-password",
      }),
      {
        ok: true,
        value: {
          password: "new-password",
          confirmPassword: "new-password",
        },
      },
    );
  });
});

describe("password recovery browser contract", () => {
  it("builds and sends the exact same-origin PKCE callback URL", async () => {
    assert.equal(
      buildPasswordRecoveryRedirectUrl("https://app.example.com"),
      "https://app.example.com/auth/callback/recovery",
    );

    let request:
      | { email: string; options: { redirectTo: string } }
      | undefined;
    const result = await requestPasswordReset(" owner@example.com ", {
      origin: "https://app.example.com",
      authClient: {
        resetPasswordForEmail: async (email, options) => {
          request = { email, options };
          return { error: null };
        },
      },
    });

    assert.deepEqual(result, { ok: true });
    assert.deepEqual(request, {
      email: "owner@example.com",
      options: {
        redirectTo: "https://app.example.com/auth/callback/recovery",
      },
    });
  });

  it("updates the recovered user with only the password field", async () => {
    let payload: { password: string } | undefined;
    const result = await updateRecoveredPassword("new-password", {
      authClient: {
        updateUser: async (attributes) => {
          payload = attributes;
          return { error: null };
        },
      },
    });

    assert.deepEqual(result, { ok: true });
    assert.deepEqual(payload, { password: "new-password" });
    assert.deepEqual(Object.keys(payload ?? {}), ["password"]);
  });

  it("updates before globally signing out and exposes partial completion safely", async () => {
    const calls: string[] = [];
    const completed = await completePasswordRecovery(
      {
        password: "new-password",
        confirmPassword: "new-password",
      },
      {
        authClient: {
          updateUser: async () => {
            calls.push("update");
            return { error: null };
          },
          signOut: async (options) => {
            calls.push(`sign-out:${options.scope}`);
            return { error: null };
          },
        },
      },
    );
    assert.deepEqual(completed, {
      ok: true,
      passwordUpdated: true,
      signedOut: true,
    });
    assert.deepEqual(calls, ["update", "sign-out:global"]);

    const partial = await completePasswordRecovery(
      {
        password: "new-password",
        confirmPassword: "new-password",
      },
      {
        authClient: {
          updateUser: async () => ({ error: null }),
          signOut: async () => ({
            error: new Error("provider sign-out secret"),
          }),
        },
      },
    );
    assert.equal(partial.ok, false);
    assert.equal(partial.passwordUpdated, true);
    assert.equal(JSON.stringify(partial).includes("provider"), false);
  });

  it("sanitizes rejected and returned provider errors", async () => {
    const sentinel = "provider-secret-owner@example.com";
    const requested = await requestPasswordReset("owner@example.com", {
      origin: "https://app.example.com",
      authClient: {
        resetPasswordForEmail: async () => {
          throw new Error(sentinel);
        },
      },
    });
    const updated = await updateRecoveredPassword("new-password", {
      authClient: {
        updateUser: async () => ({ error: new Error(sentinel) }),
      },
    });
    const sanitized = sanitizePasswordRecoveryError(
      new Error(sentinel),
      "update",
    );

    assert.equal(JSON.stringify(requested).includes(sentinel), false);
    assert.equal(JSON.stringify(updated).includes(sentinel), false);
    assert.equal(JSON.stringify(sanitized).includes(sentinel), false);
  });
});
