import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  canPreserveAuthReadyStateAfterVerification,
  classifyAuthBootstrapEvent,
  resolveInitialAuthBootstrapDecision,
  resolveAuthReconcileStartPolicy,
  shouldApplyAuthReconcileResult,
} from "@/lib/auth/reconcile-policy";
import { getAuthSignOutFailureMessage } from "@/lib/auth/session-state";
import { resolveReconcileIdentityStatus } from "@/components/auth/AuthSessionProvider";

const readyAccountA = {
  status: "authenticated" as const,
  currentUserId: "user-a",
  currentProfileId: "user-a",
  accountExpected: true,
  accountIntent: true,
};

describe("authenticated reconciliation policy", () => {
  it("preserves ready state for same-ID USER_UPDATED", () => {
    assert.deepEqual(
      resolveAuthReconcileStartPolicy({
        ...readyAccountA,
        sessionUserId: "user-a",
      }),
      {
        preserveReadyState: true,
        clearAccountState: false,
        statusBeforeVerification: "authenticated",
        verifyUserRemotely: true,
      },
    );
  });

  it("preserves ready state for same-ID TOKEN_REFRESHED", () => {
    const policy = resolveAuthReconcileStartPolicy({
      ...readyAccountA,
      sessionUserId: "user-a",
    });
    assert.equal(policy.preserveReadyState, true);
    assert.equal(policy.statusBeforeVerification, "authenticated");
  });

  it("preserves ready state for manual refresh pending verification", () => {
    const policy = resolveAuthReconcileStartPolicy(readyAccountA);
    assert.equal(policy.preserveReadyState, true);
    assert.equal(policy.clearAccountState, false);
    assert.equal(policy.statusBeforeVerification, "authenticated");
  });

  it("clears account A before reconciling a session that expects account B", () => {
    assert.deepEqual(
      resolveAuthReconcileStartPolicy({
        ...readyAccountA,
        sessionUserId: "user-b",
      }),
      {
        preserveReadyState: false,
        clearAccountState: true,
        statusBeforeVerification: "authenticated-initializing",
        verifyUserRemotely: true,
      },
    );
  });

  it("does not preserve account A when getUser verifies account B", () => {
    const startPolicy = resolveAuthReconcileStartPolicy({
      ...readyAccountA,
      sessionUserId: "user-a",
    });
    assert.equal(
      canPreserveAuthReadyStateAfterVerification({
        startPolicy,
        currentUserId: "user-a",
        currentProfileId: "user-a",
        verifiedUserId: "user-b",
      }),
      false,
    );
  });

  it("fails closed for verification errors and missing verified users", () => {
    assert.equal(
      resolveReconcileIdentityStatus({
        userError: true,
        hasUser: false,
        accountExpected: true,
        accountIntent: true,
      }),
      "error",
    );
    assert.equal(
      resolveReconcileIdentityStatus({
        userError: false,
        hasUser: false,
        accountExpected: true,
        accountIntent: true,
      }),
      "expired",
    );
  });

  it("boots an intent-free guest after authoritative null evidence without verification", () => {
    assert.deepEqual(
      resolveAuthReconcileStartPolicy({
        status: "loading",
        currentUserId: null,
        currentProfileId: null,
        accountExpected: false,
        accountIntent: false,
      }),
      {
        preserveReadyState: false,
        clearAccountState: true,
        statusBeforeVerification: "anonymous",
        verifyUserRemotely: false,
      },
    );
  });

  it("keeps a no-session INITIAL_SESSION event anonymous without verification", () => {
    const policy = resolveAuthReconcileStartPolicy({
      status: "anonymous",
      currentUserId: null,
      currentProfileId: null,
      accountExpected: false,
      accountIntent: false,
      sessionUserId: null,
    });
    assert.equal(policy.statusBeforeVerification, "anonymous");
    assert.equal(policy.verifyUserRemotely, false);
  });

  it("requires verified bootstrap for a real session even in stored guest mode", () => {
    const policy = resolveAuthReconcileStartPolicy({
      status: "anonymous",
      currentUserId: null,
      currentProfileId: null,
      accountExpected: true,
      accountIntent: false,
      sessionUserId: "user-a",
    });
    assert.equal(policy.preserveReadyState, false);
    assert.equal(policy.statusBeforeVerification, "authenticated-initializing");
    assert.equal(policy.verifyUserRemotely, true);
  });

  it("still verifies and fails closed when account intent exists", () => {
    const policy = resolveAuthReconcileStartPolicy({
      status: "loading",
      currentUserId: null,
      currentProfileId: null,
      accountExpected: false,
      accountIntent: true,
      sessionUserId: null,
    });
    assert.equal(policy.verifyUserRemotely, true);
    assert.equal(
      resolveReconcileIdentityStatus({
        userError: false,
        hasUser: false,
        accountExpected: false,
        accountIntent: true,
      }),
      "expired",
    );
    assert.equal(
      resolveReconcileIdentityStatus({
        userError: true,
        hasUser: false,
        accountExpected: false,
        accountIntent: true,
      }),
      "error",
    );
  });

  it("rejects stale reconciliation generations", () => {
    assert.equal(shouldApplyAuthReconcileResult(4, 4), true);
    assert.equal(shouldApplyAuthReconcileResult(4, 5), false);
  });
});

describe("initial auth bootstrap coordination", () => {
  it("waits instead of publishing anonymous while INITIAL_SESSION is delayed", () => {
    assert.deepEqual(
      resolveInitialAuthBootstrapDecision({
        local: { state: "resolved", sessionUserId: null },
        event: { state: "pending" },
      }),
      { type: "wait" },
    );
    assert.deepEqual(
      resolveInitialAuthBootstrapDecision({
        local: { state: "resolved", sessionUserId: null },
        event: { state: "resolved", sessionUserId: "user-a" },
      }),
      { type: "account", sessionUserId: "user-a" },
    );
  });

  it("publishes anonymous only after both sources confirm a true null session", () => {
    const decision = resolveInitialAuthBootstrapDecision({
      local: { state: "resolved", sessionUserId: null },
      event: { state: "resolved", sessionUserId: null },
    });
    assert.deepEqual(decision, { type: "anonymous" });

    const guestPolicy = resolveAuthReconcileStartPolicy({
      status: "loading",
      currentUserId: null,
      currentProfileId: null,
      accountExpected: false,
      accountIntent: false,
      sessionUserId: null,
    });
    assert.equal(guestPolicy.verifyUserRemotely, false);
  });

  it("fails closed on a local session-read error", () => {
    assert.deepEqual(
      resolveInitialAuthBootstrapDecision({
        local: { state: "error" },
        event: { state: "pending" },
      }),
      { type: "error" },
    );
  });

  it("lets the first real session win and ignores a later local fallback", () => {
    const eventDecision = resolveInitialAuthBootstrapDecision({
      local: { state: "pending" },
      event: { state: "resolved", sessionUserId: "user-a" },
    });
    assert.deepEqual(eventDecision, {
      type: "account",
      sessionUserId: "user-a",
    });
    assert.equal(shouldApplyAuthReconcileResult(7, 8), false);
  });

  it("lets a valid local session start account bootstrap while the event is pending", () => {
    assert.deepEqual(
      resolveInitialAuthBootstrapDecision({
        local: { state: "resolved", sessionUserId: "user-a" },
        event: { state: "pending" },
      }),
      { type: "account", sessionUserId: "user-a" },
    );
  });

  it("never exposes a sign-out provider sentinel in UI copy", () => {
    const sentinel = "supabase-secret-signout-details";
    const providerError = new Error(sentinel);
    const message = getAuthSignOutFailureMessage(providerError);
    assert.equal(message.includes(providerError.message), false);
    assert.equal(message, "Gagal mengakhiri sesi. Silakan coba lagi.");
  });

  it("ignores delayed INITIAL_SESSION null after local account bootstrap", () => {
    const initialDecision = resolveInitialAuthBootstrapDecision({
      local: { state: "resolved", sessionUserId: "user-a" },
      event: { state: "pending" },
    });
    assert.deepEqual(initialDecision, {
      type: "account",
      sessionUserId: "user-a",
    });

    const accountPolicy = resolveAuthReconcileStartPolicy({
      status: "loading",
      currentUserId: null,
      currentProfileId: null,
      accountExpected: true,
      accountIntent: false,
      sessionUserId: "user-a",
    });
    assert.equal(accountPolicy.verifyUserRemotely, true);

    let generation = 12;
    const operationGeneration = generation;
    const classification = classifyAuthBootstrapEvent(
      "INITIAL_SESSION",
      true,
    );
    if (classification === "normal-transition") generation += 1;

    assert.equal(classification, "ignore-delayed-initial");
    assert.equal(generation, operationGeneration);
    assert.equal(
      shouldApplyAuthReconcileResult(operationGeneration, generation),
      true,
    );
  });

  it("processes a true later SIGNED_OUT as a normal transition", () => {
    assert.equal(
      classifyAuthBootstrapEvent("SIGNED_OUT", true),
      "normal-transition",
    );
  });
});
