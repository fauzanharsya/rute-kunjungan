import type { AuthSessionStatus } from "@/lib/auth/session-state";

export type InitialAuthLocalEvidence =
  | { state: "pending" }
  | { state: "error" }
  | { state: "resolved"; sessionUserId: string | null };

export type InitialAuthEventEvidence =
  | { state: "pending" }
  | { state: "resolved"; sessionUserId: string | null };

export type InitialAuthBootstrapDecision =
  | { type: "wait" }
  | { type: "error" }
  | { type: "anonymous" }
  | { type: "account"; sessionUserId: string };

export type AuthBootstrapEventClassification =
  | "initial-evidence"
  | "ignore-delayed-initial"
  | "normal-transition";

export function classifyAuthBootstrapEvent(
  event: string,
  initialBootstrapResolved: boolean,
): AuthBootstrapEventClassification {
  if (event === "INITIAL_SESSION") {
    return initialBootstrapResolved
      ? "ignore-delayed-initial"
      : "initial-evidence";
  }
  return initialBootstrapResolved
    ? "normal-transition"
    : "initial-evidence";
}

export function resolveInitialAuthBootstrapDecision({
  local,
  event,
}: {
  local: InitialAuthLocalEvidence;
  event: InitialAuthEventEvidence;
}): InitialAuthBootstrapDecision {
  if (local.state === "resolved" && local.sessionUserId !== null) {
    return { type: "account", sessionUserId: local.sessionUserId };
  }
  if (event.state === "resolved" && event.sessionUserId !== null) {
    return { type: "account", sessionUserId: event.sessionUserId };
  }
  if (local.state === "error") return { type: "error" };
  if (
    local.state === "resolved" &&
    local.sessionUserId === null &&
    event.state === "resolved" &&
    event.sessionUserId === null
  ) {
    return { type: "anonymous" };
  }
  return { type: "wait" };
}

export interface AuthReconcileStartInput {
  status: AuthSessionStatus;
  currentUserId: string | null;
  currentProfileId: string | null;
  accountExpected: boolean;
  accountIntent: boolean;
  sessionUserId?: string | null;
}

export interface AuthReconcileStartPolicy {
  preserveReadyState: boolean;
  clearAccountState: boolean;
  statusBeforeVerification: AuthSessionStatus;
  verifyUserRemotely: boolean;
}

export function resolveAuthReconcileStartPolicy(
  input: AuthReconcileStartInput,
): AuthReconcileStartPolicy {
  const hasAccountState =
    input.currentUserId !== null || input.currentProfileId !== null;
  const hasVerifiedReadyState =
    input.status === "authenticated" &&
    input.currentUserId !== null &&
    input.currentProfileId === input.currentUserId;
  const expectedIdentityMatches =
    input.sessionUserId === undefined ||
    input.sessionUserId === input.currentUserId;
  const preserveReadyState =
    input.accountExpected &&
    hasVerifiedReadyState &&
    expectedIdentityMatches;
  const enterAnonymousWithoutVerification =
    !input.accountExpected && !input.accountIntent && !hasAccountState;

  return {
    preserveReadyState,
    clearAccountState:
      enterAnonymousWithoutVerification ||
      (hasAccountState && !preserveReadyState),
    statusBeforeVerification: enterAnonymousWithoutVerification
      ? "anonymous"
      : preserveReadyState
        ? "authenticated"
        : input.accountExpected || hasAccountState
          ? "authenticated-initializing"
          : input.status,
    verifyUserRemotely: !enterAnonymousWithoutVerification,
  };
}

export function shouldApplyAuthReconcileResult(
  operationGeneration: number,
  currentGeneration: number,
): boolean {
  return operationGeneration === currentGeneration;
}

export function canPreserveAuthReadyStateAfterVerification({
  startPolicy,
  currentUserId,
  currentProfileId,
  verifiedUserId,
}: {
  startPolicy: AuthReconcileStartPolicy;
  currentUserId: string | null;
  currentProfileId: string | null;
  verifiedUserId: string;
}): boolean {
  return (
    startPolicy.preserveReadyState &&
    currentUserId === verifiedUserId &&
    currentProfileId === verifiedUserId
  );
}
