import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { AccountProfileAdapter } from "@/lib/profile/client";
import { ProfileModeError, ProfileStaleOperationError } from "@/lib/profile/errors";
import { runProfileOperation } from "@/lib/profile/operation-context";
import type { ProfileOperationContext } from "@/lib/profile/operation-context";
import {
  readProfileForContext,
  resolveProfileBootstrap,
  updateProfileForContext,
} from "@/lib/profile/source";
import type { UserProfile } from "@/types/domain";

const profile: UserProfile = {
  id: "user-a",
  fullName: "Pemilik UMKM",
  email: "owner@example.com",
  createdAt: "2026-08-11T00:00:00.000Z",
  updatedAt: "2026-08-11T00:00:00.000Z",
};

describe("profile source selection", () => {
  it("accepts bootstrap only for the verified account identity", () => {
    assert.equal(
      resolveProfileBootstrap(
        { mode: "account", userId: "user-a" },
        profile,
      ),
      profile,
    );
    assert.equal(
      resolveProfileBootstrap({ mode: "account", userId: "user-b" }, profile),
      null,
    );
  });

  it("returns guest null without making an account request", async () => {
    let requests = 0;
    const adapter: AccountProfileAdapter = {
      read: async () => {
        requests += 1;
        return profile;
      },
      update: async () => {
        requests += 1;
        return profile;
      },
    };
    assert.equal(
      await readProfileForContext({ mode: "guest", userId: null }, adapter),
      null,
    );
    await assert.rejects(
      updateProfileForContext(
        { mode: "guest", userId: null },
        { fullName: "Baru" },
        adapter,
      ),
      ProfileModeError,
    );
    assert.equal(requests, 0);
  });
});

describe("profile operation identity and generation guards", () => {
  it("rejects an account result after an account-guest-account ABA transition", async () => {
    let release: ((value: UserProfile) => void) | undefined;
    const pending = new Promise<UserProfile>((resolve) => {
      release = resolve;
    });
    let current: ProfileOperationContext = {
      mode: "account",
      userId: "user-a",
      generation: 1,
    };
    const operation = runProfileOperation(current, () => current, () => pending);
    current = { mode: "guest", userId: null, generation: 2 };
    current = { mode: "account", userId: "user-a", generation: 3 };
    release?.(profile);
    await assert.rejects(operation, ProfileStaleOperationError);
  });

  it("rejects a mutation result after identity transition", async () => {
    let release: ((value: UserProfile) => void) | undefined;
    const pending = new Promise<UserProfile>((resolve) => {
      release = resolve;
    });
    let current: ProfileOperationContext = {
      mode: "account",
      userId: "user-a",
      generation: 1,
    };
    const operation = runProfileOperation(current, () => current, () => pending);
    current = { mode: "account", userId: "user-b", generation: 2 };
    release?.(profile);
    await assert.rejects(operation, ProfileStaleOperationError);
  });
});
