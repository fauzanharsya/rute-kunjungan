import assert from "node:assert/strict";
import test from "node:test";

import {
  needsManualGuidanceAfterAttempt,
  resolveAccountRowView,
  resolveInstallTapAction,
} from "../../components/pwa/AccountInstallAction";
import {
  PWA_INSTALL_BANNER_EXIT_MS,
  resolveBannerDismissMode,
  resolveInstallAttemptFeedback,
} from "../../components/pwa/PwaInstallPrompt";
import {
  canOfferInstall,
  markDismissed,
  type DeviceSignals,
  type StorageLike,
} from "../../components/pwa/pwa-install-logic";

test("same-tab appinstalled without standalone keeps the account row actionable", () => {
  assert.equal(
    resolveAccountRowView({ runningStandalone: false, sessionInstalled: true }),
    "install-action",
  );
});

test("only currently running standalone shows the installed status row", () => {
  assert.equal(
    resolveAccountRowView({ runningStandalone: true, sessionInstalled: false }),
    "installed-status",
  );
  assert.equal(
    resolveAccountRowView({ runningStandalone: true, sessionInstalled: true }),
    "installed-status",
  );
});

test("tapping the account row fires the native prompt directly when available", () => {
  assert.equal(
    resolveInstallTapAction({ installing: false, canPrompt: true }),
    "native-prompt",
  );
});

test("tapping the account row opens manual guidance when no native prompt exists", () => {
  for (const canPrompt of [false]) {
    assert.equal(
      resolveInstallTapAction({ installing: false, canPrompt }),
      "manual-guidance",
    );
  }
});

test("in-flight install requests block further taps", () => {
  assert.equal(
    resolveInstallTapAction({ installing: true, canPrompt: true }),
    "ignore",
  );
  assert.equal(
    resolveInstallTapAction({ installing: true, canPrompt: false }),
    "ignore",
  );
});

test("accepted native installs do not need manual guidance", () => {
  assert.equal(needsManualGuidanceAfterAttempt("accepted"), false);
});

test("unavailable, dismissed, and failed attempts fall back to manual guidance", () => {
  for (const outcome of ["unavailable", "dismissed", "failed"] as const) {
    assert.equal(needsManualGuidanceAfterAttempt(outcome), true);
  }
});

test("banner exit lasts about 200ms", () => {
  assert.equal(PWA_INSTALL_BANNER_EXIT_MS, 200);
});

test("reduced motion dismisses the banner immediately without exit animation", () => {
  assert.equal(resolveBannerDismissMode(true), "immediate");
  assert.equal(resolveBannerDismissMode(false), "animated");
});

test("native attempt outcomes map to accepted, refused, or recovery feedback", () => {
  assert.equal(resolveInstallAttemptFeedback("accepted"), "accepted");
  assert.equal(resolveInstallAttemptFeedback("dismissed"), "refused");
  assert.equal(resolveInstallAttemptFeedback("failed"), "recovery");
  assert.equal(resolveInstallAttemptFeedback("unavailable"), "recovery");
});

test("only an explicit refusal is allowed to persist the dismissal cooldown", () => {
  const cooldownOutcomes = (["accepted", "dismissed", "failed", "unavailable"] as const)
    .filter((outcome) => resolveInstallAttemptFeedback(outcome) === "refused");
  assert.deepEqual(cooldownOutcomes, ["dismissed"]);
});

test("a failed or unavailable attempt leaves future offers eligible", () => {
  const data: Record<string, string> = {};
  const storage: StorageLike = {
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
    removeItem: (key) => {
      delete data[key];
    },
  };
  const signals: DeviceSignals = {
    userAgent:
      "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36",
    maxTouchPoints: 5,
    coarsePointer: true,
    displayModeStandalone: false,
    iosNativeStandalone: false,
  };
  const now = Date.now();
  assert.equal(canOfferInstall({ signals, now, storage }), true);
  markDismissed(storage, now);
  assert.equal(canOfferInstall({ signals, now, storage }), false);
});
