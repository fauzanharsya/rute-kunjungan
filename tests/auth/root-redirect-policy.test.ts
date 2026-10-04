import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveRootEntryDecision, type RootModeEvidence } from "@/lib/auth/root-redirect-policy";
import type { AuthSessionStatus } from "@/lib/auth/session-state";

const modes: RootModeEvidence[] = [
  { state: "pending" },
  { state: "unavailable" },
  ...[null, "guest", "account", "unsupported", undefined, {}, true].map(
    (mode): RootModeEvidence => ({ state: "resolved", mode }),
  ),
];

describe("pure root entry policy", () => {
  for (const status of ["loading", "authenticated-initializing"] as const) {
    it(`${status} waits regardless of mode or retained account fields`, () => {
      for (const mode of modes) {
        assert.equal(resolveRootEntryDecision({ status, userId: "owner-a", profileId: "owner-a", mode }), "wait");
      }
    });
  }

  it("verified matching account wins over stale guest mode and storage failures", () => {
    for (const mode of modes) {
      assert.equal(resolveRootEntryDecision({ status: "authenticated", userId: "owner-a", profileId: "owner-a", mode }), "home");
    }
  });

  for (const status of ["expired", "error", "authenticated"] as const) {
    it(`${status} cannot fall back to guest with missing, empty or mismatched identity`, () => {
      for (const [userId, profileId] of [[null, null], ["", ""], ["owner-a", null], [null, "owner-a"], ["owner-b", "owner-a"]]) {
        for (const mode of modes) {
          assert.equal(resolveRootEntryDecision({ status, userId: userId ?? null, profileId: profileId ?? null, mode }), "welcome");
        }
      }
    });
  }

  it("only explicitly chosen guest can enter anonymously", () => {
    for (const mode of modes) {
      const expected = mode.state === "pending" ? "wait" : mode.state === "resolved" && mode.mode === "guest" ? "home" : "welcome";
      assert.equal(resolveRootEntryDecision({ status: "anonymous", userId: null, profileId: null, mode }), expected);
    }
  });

  it("anonymous with leftover account fields fails closed", () => {
    assert.equal(resolveRootEntryDecision({ status: "anonymous", userId: "owner-a", profileId: "owner-a", mode: { state: "resolved", mode: "guest" } }), "welcome");
  });

  it("does not mutate supplied evidence", () => {
    const input = Object.freeze({ status: "anonymous" as AuthSessionStatus, userId: null, profileId: null, mode: Object.freeze({ state: "resolved" as const, mode: "guest" }) });
    assert.equal(resolveRootEntryDecision(input), "home");
    assert.equal(resolveRootEntryDecision(input), "home");
  });
});
