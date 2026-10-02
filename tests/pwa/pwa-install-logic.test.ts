import assert from "node:assert/strict";
import test from "node:test";

import {
  PWA_INSTALL_DISMISS_COOLDOWN_MS,
  PWA_PROMPT_DISMISSED_UNTIL_KEY,
  PWA_PROMPT_CONVERTED_KEY,
  canOfferInstall,
  clearStaleConvertedFlag,
  isCoolingDown,
  isIosDevice,
  isMobileDevice,
  isStandaloneApp,
  markDismissed,
  readDismissedUntil,
  resolveInstallAttempt,
  type DeviceSignals,
  type InstallPromptLike,
  type StorageLike,
} from "../../components/pwa/pwa-install-logic";

function fakeStorage(initial: Record<string, string> = {}): StorageLike & {
  data: Record<string, string>;
} {
  const data: Record<string, string> = { ...initial };
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
    removeItem: (key) => {
      delete data[key];
    },
  };
}

function androidSignals(overrides: Partial<DeviceSignals> = {}): DeviceSignals {
  return {
    userAgent:
      "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36",
    maxTouchPoints: 5,
    coarsePointer: true,
    displayModeStandalone: false,
    iosNativeStandalone: false,
    ...overrides,
  };
}

function iosSignals(overrides: Partial<DeviceSignals> = {}): DeviceSignals {
  return {
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1",
    maxTouchPoints: 5,
    coarsePointer: true,
    displayModeStandalone: false,
    iosNativeStandalone: false,
    ...overrides,
  };
}

const NOW = 1_760_000_000_000;

test("isStandaloneApp detects display-mode standalone and iOS native standalone", () => {
  assert.equal(isStandaloneApp(androidSignals()), false);
  assert.equal(
    isStandaloneApp({ displayModeStandalone: true, iosNativeStandalone: false }),
    true,
  );
  assert.equal(
    isStandaloneApp({ displayModeStandalone: false, iosNativeStandalone: true }),
    true,
  );
});

test("isIosDevice covers iPhone, iPad, and iPadOS desktop-UA case", () => {
  assert.equal(isIosDevice(iosSignals()), true);
  assert.equal(
    isIosDevice({
      userAgent: "Mozilla/5.0 (iPad; CPU OS 17_2 like Mac OS X)",
      maxTouchPoints: 5,
    }),
    true,
  );
  assert.equal(
    isIosDevice({
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
      maxTouchPoints: 0,
    }),
    false,
  );
  assert.equal(
    isIosDevice({
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
      maxTouchPoints: 5,
    }),
    true,
  );
  assert.equal(isIosDevice(androidSignals()), false);
});

test("isMobileDevice excludes desktop including narrow desktop windows", () => {
  assert.equal(isMobileDevice(androidSignals()), true);
  assert.equal(isMobileDevice(iosSignals()), true);
  assert.equal(
    isMobileDevice({
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
      maxTouchPoints: 0,
      coarsePointer: false,
    }),
    false,
  );
  assert.equal(
    isMobileDevice({
      userAgent: "Mozilla/5.0 (X11; Linux x86_64) Firefox/130.0",
      maxTouchPoints: 0,
      coarsePointer: true,
    }),
    false,
  );
  assert.equal(
    isMobileDevice({
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15",
      maxTouchPoints: 0,
      coarsePointer: false,
    }),
    false,
  );
});

test("readDismissedUntil tolerates missing, corrupt, and storage-failure values", () => {
  assert.equal(readDismissedUntil(fakeStorage()), null);
  assert.equal(
    readDismissedUntil(fakeStorage({ [PWA_PROMPT_DISMISSED_UNTIL_KEY]: "123" })),
    123,
  );
  assert.equal(
    readDismissedUntil(fakeStorage({ [PWA_PROMPT_DISMISSED_UNTIL_KEY]: "garbage" })),
    null,
  );
  assert.equal(
    readDismissedUntil({
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => undefined,
    }),
    null,
  );
});

test("isCoolingDown compares now against the stored deadline", () => {
  assert.equal(isCoolingDown(NOW, null), false);
  assert.equal(isCoolingDown(NOW, NOW + 1), true);
  assert.equal(isCoolingDown(NOW, NOW), false);
  assert.equal(isCoolingDown(NOW, NOW - 1), false);
});

test("markDismissed stores a three-day deadline", () => {
  const storage = fakeStorage();
  const until = markDismissed(storage, NOW);
  assert.equal(until, NOW + PWA_INSTALL_DISMISS_COOLDOWN_MS);
  assert.equal(storage.data[PWA_PROMPT_DISMISSED_UNTIL_KEY], String(until));
});

test("clearStaleConvertedFlag removes the obsolete key without touching cooldown", () => {
  const storage = fakeStorage({
    [PWA_PROMPT_CONVERTED_KEY]: "1",
    [PWA_PROMPT_DISMISSED_UNTIL_KEY]: "999",
  });
  clearStaleConvertedFlag(storage);
  assert.equal(PWA_PROMPT_CONVERTED_KEY in storage.data, false);
  assert.equal(storage.data[PWA_PROMPT_DISMISSED_UNTIL_KEY], "999");
});

test("clearStaleConvertedFlag tolerates storage failures and missing keys", () => {
  assert.doesNotThrow(() => clearStaleConvertedFlag(fakeStorage()));
  assert.doesNotThrow(() =>
    clearStaleConvertedFlag({
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
      removeItem: () => {
        throw new Error("SecurityError");
      },
    }),
  );
});

test("canOfferInstall requires a non-standalone mobile device outside cooldown", () => {
  assert.equal(
    canOfferInstall({ signals: androidSignals(), now: NOW, storage: fakeStorage() }),
    true,
  );
  assert.equal(
    canOfferInstall({
      signals: androidSignals({ displayModeStandalone: true }),
      now: NOW,
      storage: fakeStorage(),
    }),
    false,
  );
  assert.equal(
    canOfferInstall({
      signals: androidSignals({ userAgent: "Mozilla/5.0 (Windows NT 10.0)" }),
      now: NOW,
      storage: fakeStorage(),
    }),
    false,
  );
  assert.equal(
    canOfferInstall({
      signals: androidSignals(),
      now: NOW,
      storage: fakeStorage({ [PWA_PROMPT_DISMISSED_UNTIL_KEY]: String(NOW + 1000) }),
    }),
    false,
  );
  assert.equal(
    canOfferInstall({
      signals: androidSignals(),
      now: NOW + 5000,
      storage: fakeStorage({ [PWA_PROMPT_DISMISSED_UNTIL_KEY]: String(NOW) }),
    }),
    true,
  );
});

test("a stale converted flag no longer hides future install offers", () => {
  assert.equal(
    canOfferInstall({
      signals: androidSignals(),
      now: NOW,
      storage: fakeStorage({ [PWA_PROMPT_CONVERTED_KEY]: "1" }),
    }),
    true,
  );
  assert.equal(
    canOfferInstall({
      signals: androidSignals({ displayModeStandalone: true }),
      now: NOW,
      storage: fakeStorage({ [PWA_PROMPT_CONVERTED_KEY]: "1" }),
    }),
    false,
  );
});

test("canOfferInstall offers the share-menu guide to every iOS browser", () => {
  assert.equal(
    canOfferInstall({ signals: iosSignals(), now: NOW, storage: fakeStorage() }),
    true,
  );
  assert.equal(
    canOfferInstall({
      signals: {
        ...iosSignals(),
        userAgent: iosSignals().userAgent.replace("Version/17.2", "CriOS/120.0"),
      },
      now: NOW,
      storage: fakeStorage(),
    }),
    true,
  );
  assert.equal(
    canOfferInstall({
      signals: {
        ...iosSignals(),
        userAgent:
          "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/120.0 Mobile/15E148 Safari/604.1",
      },
      now: NOW,
      storage: fakeStorage(),
    }),
    true,
  );
  assert.equal(
    canOfferInstall({
      signals: {
        ...iosSignals(),
        userAgent: iosSignals().userAgent.replace("Version/17.2", "EdgiOS/120.0"),
        displayModeStandalone: true,
      },
      now: NOW,
      storage: fakeStorage(),
    }),
    false,
  );
});

test("resolveInstallAttempt maps prompt outcomes", async () => {
  const accepted: InstallPromptLike = {
    prompt: async () => undefined,
    userChoice: Promise.resolve({ outcome: "accepted" }),
  };
  const dismissed: InstallPromptLike = {
    prompt: async () => undefined,
    userChoice: Promise.resolve({ outcome: "dismissed" }),
  };
  assert.equal(await resolveInstallAttempt(accepted), "accepted");
  assert.equal(await resolveInstallAttempt(dismissed), "dismissed");
});

test("resolveInstallAttempt never rejects when prompt or userChoice fails", async () => {
  const promptFails: InstallPromptLike = {
    prompt: () => Promise.reject(new Error("not allowed in context")),
    userChoice: Promise.resolve({ outcome: "accepted" }),
  };
  const choiceFails: InstallPromptLike = {
    prompt: async () => undefined,
    userChoice: Promise.reject(new Error("aborted")),
  };
  assert.equal(await resolveInstallAttempt(promptFails), "failed");
  assert.equal(await resolveInstallAttempt(choiceFails), "failed");
});
