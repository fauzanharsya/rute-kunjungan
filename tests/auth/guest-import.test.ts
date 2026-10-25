import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

import { createDefaultGuestEnvelope } from "@/lib/guest/types";
import { readGuestEnvelope, writeGuestEnvelope } from "@/lib/guest/store";
import type { GuestEnvelope } from "@/lib/guest/types";

import {
  shouldPromptImport,
  recordImportPrompt,
  recordImportComplete,
  resetImportState,
  getImportState,
  canImportGuestData,
  getGuestImportedAt,
} from "@/lib/guest/import-state";

// ---------------------------------------------------------------------------
// Mock localStorage
// ---------------------------------------------------------------------------

const fakeStore = new Map<string, string>();
let storageAccessible = true;

const mockLocalStorage: Storage = {
  get length() {
    return fakeStore.size;
  },
  key(index: number): string | null {
    return [...fakeStore.keys()][index] ?? null;
  },
  getItem(key: string): string | null {
    if (!storageAccessible) throw new Error("Storage not available");
    return fakeStore.get(key) ?? null;
  },
  setItem(key: string, value: string): void {
    if (!storageAccessible) throw new Error("Storage not available");
    fakeStore.set(key, value);
  },
  removeItem(key: string): void {
    if (!storageAccessible) throw new Error("Storage not available");
    fakeStore.delete(key);
  },
  clear(): void {
    fakeStore.clear();
  },
};

beforeEach(() => {
  fakeStore.clear();
  storageAccessible = true;
  Object.defineProperty(globalThis, "localStorage", {
    value: mockLocalStorage,
    writable: true,
    configurable: true,
  });
});

afterEach(() => {
  delete (globalThis as Record<string, unknown>).localStorage;
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function createMeaningfulEnvelope(overrides: Partial<GuestEnvelope> = {}): GuestEnvelope {
  return {
    ...createDefaultGuestEnvelope(new Date("2026-07-01T00:00:00.000Z")),
    customers: [
      {
        id: "c_test",
        name: "Test",
        address: "Jl. Test",
        latitude: -6.2,
        longitude: 106.8,
        createdAt: "2026-07-01T00:00:00.000Z",
        updatedAt: "2026-07-01T00:00:00.000Z",
      },
    ],
    importState: {
      lastPromptedUserId: null,
      lastImportedUserId: null,
      lastImportedAt: null,
    },
    ...overrides,
  };
}

function createEmptyEnvelope(): GuestEnvelope {
  return {
    ...createDefaultGuestEnvelope(new Date("2026-07-01T00:00:00.000Z")),
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("Guest Import — shouldPromptImport", () => {
  it("should return false when guest has no meaningful data", () => {
    writeGuestEnvelope(createEmptyEnvelope());

    const result = shouldPromptImport("user-1");
    assert.equal(result, false);
  });

  it("should return true when guest has meaningful data and not yet imported", () => {
    writeGuestEnvelope(createMeaningfulEnvelope());

    const result = shouldPromptImport("user-1");
    assert.equal(result, true);
  });

  it("should return false when guest data has already been imported for this user", () => {
    writeGuestEnvelope(
      createMeaningfulEnvelope({
        importState: {
          lastPromptedUserId: "user-1",
          lastImportedUserId: "user-1",
          lastImportedAt: "2026-07-01T00:00:00.000Z",
        },
      }),
    );

    assert.equal(shouldPromptImport("user-1"), false);
  });

  it("should return true for a different user even after import", () => {
    writeGuestEnvelope(
      createMeaningfulEnvelope({
        importState: {
          lastPromptedUserId: "user-1",
          lastImportedUserId: "user-1",
          lastImportedAt: "2026-07-01T00:00:00.000Z",
        },
      }),
    );

    assert.equal(shouldPromptImport("user-2"), true);
  });

  it("should not return true for same user after import even if prompted another user", () => {
    writeGuestEnvelope(
      createMeaningfulEnvelope({
        importState: {
          lastPromptedUserId: "user-99",
          lastImportedUserId: "user-1",
          lastImportedAt: "2026-07-01T00:00:00.000Z",
        },
      }),
    );

    assert.equal(shouldPromptImport("user-1"), false);
  });
});

describe("Guest Import — recordImportPrompt", () => {
  it("should set lastPromptedUserId", () => {
    writeGuestEnvelope(createMeaningfulEnvelope());

    recordImportPrompt("user-1");
    const state = getImportState();

    assert.equal(state.lastPromptedUserId, "user-1");
    assert.equal(state.lastImportedUserId, null);
  });

  it("should not overwrite lastImportedUserId", () => {
    writeGuestEnvelope(
      createMeaningfulEnvelope({
        importState: {
          lastPromptedUserId: null,
          lastImportedUserId: "user-1",
          lastImportedAt: "2026-07-01T00:00:00.000Z",
        },
      }),
    );

    recordImportPrompt("user-2");
    const state = getImportState();

    assert.equal(state.lastPromptedUserId, "user-2");
    assert.equal(state.lastImportedUserId, "user-1");
  });
});

describe("Guest Import — recordImportComplete", () => {
  it("should set all import fields", () => {
    writeGuestEnvelope(createMeaningfulEnvelope());

    recordImportComplete("user-1");
    const state = getImportState();

    assert.equal(state.lastPromptedUserId, "user-1");
    assert.equal(state.lastImportedUserId, "user-1");
    assert.ok(state.lastImportedAt, "lastImportedAt must be set");
    assert.ok(
      !Number.isNaN(Date.parse(state.lastImportedAt!)),
      "lastImportedAt must be a valid ISO date",
    );
  });

  it("should allow re-import for a different user", () => {
    writeGuestEnvelope(
      createMeaningfulEnvelope({
        importState: {
          lastPromptedUserId: "user-1",
          lastImportedUserId: "user-1",
          lastImportedAt: "2026-08-01T00:00:00.000Z",
        },
      }),
    );

    recordImportComplete("user-2");
    const state = getImportState();

    assert.equal(state.lastPromptedUserId, "user-2");
    assert.equal(state.lastImportedUserId, "user-2");
  });
});

describe("Guest Import — resetImportState", () => {
  it("should clear all import state fields", () => {
    writeGuestEnvelope(
      createMeaningfulEnvelope({
        importState: {
          lastPromptedUserId: "user-1",
          lastImportedUserId: "user-1",
          lastImportedAt: "2026-07-01T00:00:00.000Z",
        },
      }),
    );

    resetImportState();
    const state = getImportState();

    assert.equal(state.lastPromptedUserId, null);
    assert.equal(state.lastImportedUserId, null);
    assert.equal(state.lastImportedAt, null);
  });

  it("should not remove other guest data", () => {
    writeGuestEnvelope(createMeaningfulEnvelope());

    resetImportState();
    const result = readGuestEnvelope();

    assert.equal(result.envelope.customers.length, 1);
  });
});

describe("Guest Import — getImportState", () => {
  it("should return default import state for fresh envelope", () => {
    writeGuestEnvelope(createEmptyEnvelope());

    const state = getImportState();
    assert.equal(state.lastPromptedUserId, null);
    assert.equal(state.lastImportedUserId, null);
    assert.equal(state.lastImportedAt, null);
  });

  it("should return the current import state", () => {
    writeGuestEnvelope(
      createMeaningfulEnvelope({
        importState: {
          lastPromptedUserId: "user-x",
          lastImportedUserId: "user-y",
          lastImportedAt: "2026-09-01T00:00:00.000Z",
        },
      }),
    );

    const state = getImportState();
    assert.equal(state.lastPromptedUserId, "user-x");
    assert.equal(state.lastImportedUserId, "user-y");
    assert.equal(state.lastImportedAt, "2026-09-01T00:00:00.000Z");
  });
});

describe("Guest Import — separation", () => {
  it("should not expose guest data as account data (separation check)", () => {
    // Guest data stays in localStorage
    writeGuestEnvelope(createMeaningfulEnvelope());

    // The import-state module only operates on guest localStorage
    // Account data must be read separately through API/DB.
    // Verify that import state helpers don't mutate unrelated data.
    const before = readGuestEnvelope();
    assert.equal(before.envelope.customers.length, 1);

    recordImportPrompt("user-1");
    recordImportComplete("user-1");

    const after = readGuestEnvelope();
    // Customers are preserved and not removed by import tracking
    assert.equal(after.envelope.customers.length, 1);
    // Import state records are present
    assert.equal(after.envelope.importState.lastImportedUserId, "user-1");
  });

  it("should still allow guest to use app after import (guest data not cleared)", () => {
    writeGuestEnvelope(createMeaningfulEnvelope());

    recordImportComplete("user-1");

    // Guest data remains intact for continued guest use
    const result = readGuestEnvelope();
    assert.equal(result.envelope.customers.length, 1);
    assert.equal(result.envelope.importState.lastImportedUserId, "user-1");
  });

  it("should not auto-import on prompt alone", () => {
    writeGuestEnvelope(createMeaningfulEnvelope());

    recordImportPrompt("user-1");
    const state = getImportState();

    // Only prompted, not imported
    assert.equal(state.lastPromptedUserId, "user-1");
    assert.equal(state.lastImportedUserId, null);
    assert.equal(state.lastImportedAt, null);
  });
});

describe("Guest Import — declined prompt", () => {
  it("does not prompt the same user again while declined guest data is unchanged", () => {
    writeGuestEnvelope(createMeaningfulEnvelope());
    recordImportPrompt("user-1");

    assert.equal(shouldPromptImport("user-1"), false);
    assert.equal(canImportGuestData("user-1"), true);
  });

  it("prompts again after guest data changes since the decline", () => {
    writeGuestEnvelope(createMeaningfulEnvelope());
    recordImportPrompt("user-1");
    const { envelope } = readGuestEnvelope();
    writeGuestEnvelope({
      ...envelope,
      customers: [...envelope.customers, { ...envelope.customers[0]!, id: "c_new", name: "Baru" }],
    });

    assert.equal(shouldPromptImport("user-1"), true);
  });

  it("still prompts a different user after another user declined", () => {
    writeGuestEnvelope(createMeaningfulEnvelope());
    recordImportPrompt("user-1");

    assert.equal(shouldPromptImport("user-2"), true);
  });

  it("keeps prompting legacy declines that have no stored signature", () => {
    writeGuestEnvelope(
      createMeaningfulEnvelope({
        importState: { lastPromptedUserId: "user-1", lastImportedUserId: null, lastImportedAt: null },
      }),
    );

    assert.equal(shouldPromptImport("user-1"), true);
  });
});

describe("Guest Import — active route draft", () => {
  it("does not treat an active route draft alone as guest data to import", () => {
    writeGuestEnvelope({
      ...createEmptyEnvelope(),
      activeRouteDraft: {
        id: "draft-1",
        currentStep: "confirm",
        maxReachedStep: 4,
        startPoint: { label: "Rumah", address: "Jl. Merdeka", latitude: -6.2, longitude: 106.8, source: "map" },
        selectedCustomerIds: ["c1"],
        endPoint: null,
        endPointMode: "same_as_start",
        updatedAt: "2026-10-25T00:00:00.000Z",
      },
    });
    assert.equal(shouldPromptImport("user-1"), false);
    assert.equal(canImportGuestData("user-1"), false);
  });
});

describe("Guest Import — canImportGuestData", () => {
  it("is false without meaningful guest data", () => {
    writeGuestEnvelope(createEmptyEnvelope());
    assert.equal(canImportGuestData("user-1"), false);
  });

  it("is false after the data was imported for this user", () => {
    writeGuestEnvelope(createMeaningfulEnvelope());
    recordImportComplete("user-1");
    assert.equal(canImportGuestData("user-1"), false);
  });

  it("is false when guest storage is unavailable", () => {
    storageAccessible = false;
    assert.equal(canImportGuestData("user-1"), false);
  });
});

describe("Guest Import — getGuestImportedAt", () => {
  it("is null before any import", () => {
    writeGuestEnvelope(createMeaningfulEnvelope());
    assert.equal(getGuestImportedAt("user-1"), null);
  });

  it("returns the import time for the user that received the data", () => {
    writeGuestEnvelope(createMeaningfulEnvelope());
    recordImportComplete("user-1");
    const importedAt = getGuestImportedAt("user-1");
    assert.equal(importedAt, getImportState().lastImportedAt);
    assert.notEqual(importedAt, null);
  });

  it("keeps the import time after guest data changes", () => {
    writeGuestEnvelope(createMeaningfulEnvelope());
    recordImportComplete("user-1");
    const { envelope } = readGuestEnvelope();
    writeGuestEnvelope({
      ...envelope,
      customers: [...envelope.customers, { ...envelope.customers[0]!, id: "c_new", name: "Baru" }],
    });
    assert.notEqual(getGuestImportedAt("user-1"), null);
    assert.equal(canImportGuestData("user-1"), false);
  });

  it("is null for a different user", () => {
    writeGuestEnvelope(createMeaningfulEnvelope());
    recordImportComplete("user-1");
    assert.equal(getGuestImportedAt("user-2"), null);
  });

  it("is null when guest storage is unavailable", () => {
    storageAccessible = false;
    assert.equal(getGuestImportedAt("user-1"), null);
  });
});
