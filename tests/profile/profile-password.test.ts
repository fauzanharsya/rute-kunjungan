import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ProfileStaleOperationError } from "@/lib/profile/errors";
import type { ProfileOperationContext } from "@/lib/profile/operation-context";
import {
  ProfilePasswordError,
  parseProfilePasswordUpdateError,
  resolveProfilePasswordOperation,
  updateProfilePasswordForContext,
  validateProfilePasswordInput,
  type ProfilePasswordAuthClient,
  type ProfilePasswordInput,
  type SupabasePasswordUpdatePayload,
} from "@/lib/profile/password";

const validInput: ProfilePasswordInput = {
  currentPassword: "old-password",
  newPassword: "new-password",
  confirmNewPassword: "new-password",
};

const accountContext: ProfileOperationContext = {
  mode: "account",
  userId: "user-a",
  generation: 1,
};

function expectValidationCode(
  input: ProfilePasswordInput,
  code: ProfilePasswordError["code"],
): void {
  assert.throws(
    () => validateProfilePasswordInput(input),
    (error: unknown) =>
      error instanceof ProfilePasswordError && error.code === code,
  );
}

describe("profile password validation", () => {
  it("rejects missing current password", () => {
    expectValidationCode(
      { ...validInput, currentPassword: "   " },
      "CURRENT_PASSWORD_REQUIRED",
    );
  });

  it("rejects missing or short new passwords", () => {
    expectValidationCode(
      { ...validInput, newPassword: "", confirmNewPassword: "" },
      "NEW_PASSWORD_REQUIRED",
    );
    expectValidationCode(
      { ...validInput, newPassword: "short", confirmNewPassword: "short" },
      "NEW_PASSWORD_TOO_SHORT",
    );
  });

  it("requires a matching confirmation", () => {
    expectValidationCode(
      { ...validInput, confirmNewPassword: "" },
      "PASSWORD_CONFIRMATION_REQUIRED",
    );
    expectValidationCode(
      { ...validInput, confirmNewPassword: "another-password" },
      "PASSWORD_CONFIRMATION_MISMATCH",
    );
  });

  it("rejects an unchanged password", () => {
    expectValidationCode(
      {
        currentPassword: "same-password",
        newPassword: "same-password",
        confirmNewPassword: "same-password",
      },
      "PASSWORD_UNCHANGED",
    );
  });
});

describe("authenticated Supabase profile password update", () => {
  it("sends only password and the exact current_password field", async () => {
    let payload: SupabasePasswordUpdatePayload | undefined;
    const client: ProfilePasswordAuthClient = {
      updateUser: async (attributes) => {
        payload = attributes;
        return { error: null };
      },
    };

    await updateProfilePasswordForContext(
      accountContext,
      () => accountContext,
      validInput,
      client,
    );

    assert.deepEqual(payload, {
      password: "new-password",
      current_password: "old-password",
    });
    assert.deepEqual(Object.keys(payload ?? {}).sort(), [
      "current_password",
      "password",
    ]);
  });

  it("fails closed for guest and pending identity without calling Supabase", async () => {
    let calls = 0;
    const client: ProfilePasswordAuthClient = {
      updateUser: async () => {
        calls += 1;
        return { error: null };
      },
    };
    for (const context of [
      { mode: "guest", userId: null, generation: 1 },
      { mode: null, userId: null, generation: 1 },
    ] satisfies ProfileOperationContext[]) {
      await assert.rejects(
        updateProfilePasswordForContext(
          context,
          () => context,
          validInput,
          client,
        ),
        (error: unknown) =>
          error instanceof ProfilePasswordError &&
          error.code === "AUTHENTICATED_ACCOUNT_REQUIRED",
      );
    }
    assert.equal(calls, 0);
  });

  it("returns controlled errors without exposing provider details", async () => {
    const secret = "old-password";
    const parsed = parseProfilePasswordUpdateError({
      code: "unexpected_error",
      message: `internal failure involving ${secret}`,
    });
    assert.equal(parsed.code, "PASSWORD_UPDATE_FAILED");
    assert.equal(parsed.message.includes(secret), false);

    const invalidCurrent = parseProfilePasswordUpdateError({
      code: "invalid_credentials",
      message: "Current password is invalid",
    });
    assert.equal(invalidCurrent.code, "CURRENT_PASSWORD_INVALID");

    const supabaseInvalidCurrent = parseProfilePasswordUpdateError({
      code: "current_password_invalid",
      message: "Current password required when setting new password.",
    });
    assert.equal(supabaseInvalidCurrent.code, "CURRENT_PASSWORD_INVALID");
    assert.equal(supabaseInvalidCurrent.message, "Kata sandi saat ini tidak benar.");

    const weak = parseProfilePasswordUpdateError({
      code: "weak_password",
      message: "Weak password",
    });
    assert.equal(weak.code, "NEW_PASSWORD_REJECTED");
  });

  it("controls rejected Supabase calls without leaking credentials", async () => {
    const client: ProfilePasswordAuthClient = {
      updateUser: async () => {
        throw new Error(`transport failed for ${validInput.currentPassword}`);
      },
    };

    await assert.rejects(
      updateProfilePasswordForContext(
        accountContext,
        () => accountContext,
        validInput,
        client,
      ),
      (error: unknown) =>
        error instanceof ProfilePasswordError &&
        error.code === "PASSWORD_UPDATE_FAILED" &&
        !error.message.includes(validInput.currentPassword),
    );
  });

  it("rejects an account result after an account-guest-account ABA transition", async () => {
    let release: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    let current = accountContext;
    const client: ProfilePasswordAuthClient = {
      updateUser: async () => {
        await pending;
        return { error: null };
      },
    };

    const operation = updateProfilePasswordForContext(
      accountContext,
      () => current,
      validInput,
      client,
    );
    current = { mode: "guest", userId: null, generation: 2 };
    current = { mode: "account", userId: "user-a", generation: 3 };
    release?.();

    await assert.rejects(operation, ProfileStaleOperationError);
  });
});

describe("profile password pending operation guard", () => {
  it("reuses an in-flight operation for the same identity epoch", async () => {
    const epoch = {};
    let calls = 0;
    let release: (() => void) | undefined;
    const first = resolveProfilePasswordOperation(null, epoch, () => {
      calls += 1;
      return new Promise<void>((resolve) => {
        release = resolve;
      });
    });
    const duplicate = resolveProfilePasswordOperation(first, epoch, async () => {
      calls += 1;
    });

    assert.equal(duplicate, first);
    assert.equal(duplicate.promise, first.promise);
    assert.equal(calls, 1);
    release?.();
    await first.promise;
  });

  it("allows a new identity epoch to start independently", async () => {
    const settled = Promise.resolve();
    const first = { epoch: {}, promise: settled };
    let calls = 0;
    const next = resolveProfilePasswordOperation(first, {}, async () => {
      calls += 1;
    });
    assert.notEqual(next, first);
    assert.equal(calls, 1);
    await next.promise;
  });
});
