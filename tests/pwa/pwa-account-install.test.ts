import assert from "node:assert/strict";
import test from "node:test";

import {
  getManualInstallGuidance,
  isInstallAlreadyDone,
  type DeviceSignals,
} from "../../components/pwa/pwa-install-logic";

function signals(overrides: Partial<DeviceSignals> = {}): DeviceSignals {
  return {
    userAgent: "",
    maxTouchPoints: 0,
    coarsePointer: false,
    displayModeStandalone: false,
    iosNativeStandalone: false,
    ...overrides,
  };
}

const IPHONE_SAFARI_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1";
const IPHONE_CHROME_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1";
const ANDROID_CHROME_UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36";
const WINDOWS_CHROME_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
const WINDOWS_EDGE_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0";
const MACOS_FIREFOX_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:130.0) Gecko/20100101 Firefox/130.0";

test("iOS guidance uses the share menu for Safari and third-party browsers", () => {
  for (const ua of [IPHONE_SAFARI_UA, IPHONE_CHROME_UA]) {
    const guidance = getManualInstallGuidance(
      signals({ userAgent: ua, maxTouchPoints: 5, coarsePointer: true }),
    );
    assert.equal(guidance.channel, "ios-share");
    assert.ok(guidance.steps.length >= 3);
    const joined = guidance.steps.join(" ");
    assert.match(joined, /Bagikan/);
    assert.match(joined, /Add to Home Screen/);
    assert.match(joined, /Safari/);
  }
});

test("iOS guidance orders the flow: Bagikan directly or via menu, then Add to Home Screen with conditional More", () => {
  const guidance = getManualInstallGuidance(
    signals({
      userAgent: IPHONE_SAFARI_UA,
      maxTouchPoints: 5,
      coarsePointer: true,
    }),
  );
  const [openShare, findOption, confirmStep] = guidance.steps;
  assert.match(
    openShare ?? "",
    /Bagikan[^\n]*atau[^\n]*\u22ef[^\n]*Bagikan/,
    "step 1 must name both the direct Bagikan path and the menu-then-Bagikan path in order",
  );
  assert.match(
    findOption ?? "",
    /Add to Home Screen[\s\S]*jika belum terlihat[\s\S]*\u201cMore\u201d/,
    "step 2 must search Add to Home Screen first and keep More conditional",
  );
  assert.match(
    confirmStep ?? "",
    /Jika opsi tidak tersedia[\s\S]*Safari/,
    "step 3 must keep the Safari fallback conditional, not an unconditional instruction",
  );
  assert.ok(guidance.steps.every((step) => step.length <= 120));
});

test("Android guidance points at the browser three-dot menu", () => {
  const guidance = getManualInstallGuidance(
    signals({
      userAgent: ANDROID_CHROME_UA,
      maxTouchPoints: 5,
      coarsePointer: true,
    }),
  );
  assert.equal(guidance.channel, "android-browser-menu");
  assert.match(guidance.steps.join(" "), /tiga titik/);
  assert.match(guidance.steps.join(" "), /Tambahkan ke layar utama/);
});

test("Desktop Chromium guidance covers Chrome and Edge install menu entries", () => {
  const chrome = getManualInstallGuidance(signals({ userAgent: WINDOWS_CHROME_UA }));
  const edge = getManualInstallGuidance(signals({ userAgent: WINDOWS_EDGE_UA }));
  assert.equal(chrome.channel, "desktop-chromium-menu");
  assert.equal(edge.channel, "desktop-chromium-menu");
  assert.match(chrome.steps.join(" "), /bilah alamat/);
  assert.match(chrome.steps.join(" "), /Instal/);
});

test("Other browsers fall back to generic menu guidance", () => {
  const guidance = getManualInstallGuidance(signals({ userAgent: MACOS_FIREFOX_UA }));
  assert.equal(guidance.channel, "generic-browser-menu");
  assert.ok(guidance.steps.length >= 2);
});

test("isInstallAlreadyDone only trusts currently running standalone", () => {
  assert.equal(isInstallAlreadyDone({ standalone: false }), false);
  assert.equal(isInstallAlreadyDone({ standalone: true }), true);
});
