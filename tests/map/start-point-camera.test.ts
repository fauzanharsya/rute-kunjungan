import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  canApplyAutomaticGps,
  canRecenterSelectedPin,
  resolveMainRecenterTarget,
  resolveVisibleRoutePin,
  shouldBeginAutomaticGps,
  shouldFocusConfirmedGps,
  shouldShowSelectedPin,
  getSettledFocusEvent,
  transitionStartCamera,
} from "@/lib/map/start-point-camera";
import { resolveExplicitFocusTrigger, type FocusSnapshot } from "@/lib/map/focus-request";
import { shouldRecenter } from "@/lib/map/camera-ownership";
import type { LocationPoint } from "@/types/domain";

const savedPoint: LocationPoint = {
  label: "Rumah",
  address: "Alamat tersimpan",
  latitude: -6.2,
  longitude: 106.8,
  source: "saved_address",
};

const gpsPoint: LocationPoint = { ...savedPoint, source: "gps" };
const mapPoint: LocationPoint = { ...savedPoint, source: "map" };

describe("one-shot GPS and selected pin", () => {
  const input = {
    requestEpoch: 0,
    currentEpoch: 0,
    hasSelection: false,
    userOwned: false,
    pickerOpen: false,
  };

  it("centers initial GPS once without persisting a route selection", () => {
    assert.equal(shouldBeginAutomaticGps(false, true), true);
    assert.equal(shouldBeginAutomaticGps(true, true), false);
    assert.equal(shouldBeginAutomaticGps(false, false), false);
    assert.equal(canApplyAutomaticGps(input), true);
    assert.equal(canRecenterSelectedPin(null), false);
    assert.equal(shouldShowSelectedPin(null), false);
  });

  it("lets Crosshair request GPS before selection, then prioritizes the explicit pin", () => {
    assert.equal(resolveMainRecenterTarget(null, null), "request-gps");
    assert.equal(resolveMainRecenterTarget(null, { latitude: -6.2, longitude: 106.8 }), "gps");
    assert.equal(resolveMainRecenterTarget(savedPoint, { latitude: -6.2, longitude: 106.8 }), "pin");
    assert.equal(resolveMainRecenterTarget(gpsPoint, null), "pin");
  });

  it("retains the camera when GPS completes after user movement, selection, or opening a picker", () => {
    assert.equal(canApplyAutomaticGps({ ...input, currentEpoch: 1 }), false);
    assert.equal(canApplyAutomaticGps({ ...input, userOwned: true }), false);
    assert.equal(canApplyAutomaticGps({ ...input, hasSelection: true }), false);
    assert.equal(canApplyAutomaticGps({ ...input, pickerOpen: true }), false);
    assert.equal(shouldFocusConfirmedGps(1, 1, false), true);
    assert.equal(shouldFocusConfirmedGps(1, 2, false), false);
    assert.equal(shouldFocusConfirmedGps(1, 1, true), false);
  });

  it("shows the same selected green pin for GPS, saved, and map sources", () => {
    assert.equal(canRecenterSelectedPin(gpsPoint), true);
    assert.equal(canRecenterSelectedPin(savedPoint), true);
    assert.equal(shouldShowSelectedPin(gpsPoint), true);
    assert.equal(shouldShowSelectedPin(savedPoint), true);
    assert.equal(shouldShowSelectedPin(mapPoint), true);
  });

  it("shows a GPS preview pin without selecting a route point, and never invents a default pin", () => {
    const preview = { latitude: -6.2088, longitude: 106.8456 };
    assert.equal(resolveVisibleRoutePin(null, null), null);
    assert.equal(resolveVisibleRoutePin(null, preview), preview);
    assert.equal(resolveVisibleRoutePin(gpsPoint, preview), gpsPoint);
    assert.equal(resolveVisibleRoutePin(savedPoint, preview), savedPoint);
    assert.equal(canRecenterSelectedPin(null), false);
  });
});

describe("start camera phases", () => {
  it("does not call a failed initial GPS request a selection or auto-follow", () => {
    assert.equal(transitionStartCamera("idle", { type: "gps-failed" }), "idle");
    assert.equal(transitionStartCamera("recentering", { type: "recenter-failed", fallback: "user-moved" }), "user-moved");
    assert.equal(transitionStartCamera("recentering", { type: "focus-canceled" }), "idle");
    assert.equal(transitionStartCamera("idle", { type: "user-moved" }), "user-moved");
    assert.equal(transitionStartCamera("user-moved", { type: "gps-focus-requested" }), "user-moved");
  });

  it("distinguishes completed initial GPS, confirmed selection, manual move, and pin recenter", () => {
    let state = transitionStartCamera("idle", { type: "gps-focus-requested" });
    assert.equal(state, "recentering");
    state = transitionStartCamera(state, { type: "focus-completed", target: "gps" });
    assert.equal(state, "gps-centered");
    assert.equal(transitionStartCamera(state, { type: "device-position-changed" }), "idle");
    state = transitionStartCamera(state, { type: "selection-confirmed" });
    assert.equal(state, "recentering");
    state = transitionStartCamera(state, { type: "focus-completed", target: "pin" });
    assert.equal(state, "selection-centered");
    state = transitionStartCamera(state, { type: "user-moved" });
    assert.equal(state, "user-moved");
    state = transitionStartCamera(state, { type: "recenter-requested" });
    assert.equal(state, "recentering");
    assert.equal(transitionStartCamera(state, { type: "focus-completed", target: "pin" }), "selection-centered");
  });

  it("lets a deliberate GPS recenter become active only after the camera finishes", () => {
    let state = transitionStartCamera("user-moved", { type: "recenter-requested" });
    assert.equal(state, "recentering");
    state = transitionStartCamera(state, { type: "focus-completed", target: "gps" });
    assert.equal(state, "gps-centered");
  });

  it("recovers selection-centered after an interrupted selection and a completed settle", () => {
    const cancelled = transitionStartCamera("recentering", { type: "focus-canceled" });
    assert.equal(cancelled, "idle");
    const event = getSettledFocusEvent({
      trigger: "settle",
      phase: cancelled,
      userOwned: false,
      hasSelection: true,
      hasGpsPreview: false,
    });
    assert.deepEqual(event, { type: "focus-completed", target: "pin" });
    assert.equal(transitionStartCamera(cancelled, event!), "selection-centered");
  });

  it("marks a successfully centered GPS preview without a selected route point", () => {
    const event = getSettledFocusEvent({
      trigger: "settle",
      phase: "idle",
      userOwned: false,
      hasSelection: false,
      hasGpsPreview: true,
    });
    assert.deepEqual(event, { type: "focus-completed", target: "gps" });
    assert.equal(transitionStartCamera("idle", event!), "gps-centered");
  });

  it("leaves the phase unchanged when neither selection nor GPS preview exists", () => {
    const event = getSettledFocusEvent({
      trigger: "settle",
      phase: "idle",
      userOwned: false,
      hasSelection: false,
      hasGpsPreview: false,
    });
    assert.equal(event, null);
  });

  it("does not reactivate a user-owned camera or override user-moved", () => {
    const base = {
      trigger: "settle" as const,
      hasSelection: true,
      hasGpsPreview: true,
    };
    assert.equal(getSettledFocusEvent({ ...base, phase: "idle", userOwned: true }), null);
    assert.equal(getSettledFocusEvent({ ...base, phase: "user-moved", userOwned: false }), null);
  });

  it("never changes camera phase for viewport completion", () => {
    assert.equal(getSettledFocusEvent({
      trigger: "viewport",
      phase: "idle",
      userOwned: false,
      hasSelection: true,
      hasGpsPreview: true,
    }), null);
  });
});

describe("explicit-only focus requests", () => {
  const snapshot: FocusSnapshot = {
    latitude: -6.2,
    longitude: 106.8,
    zoom: 17,
    focusToken: 0,
    locateToken: 0,
    selectionToken: 0,
    autoGpsToken: 0,
    overlayElement: null,
  };

  it("does not focus merely on mount, picker opening, or coordinate changes without a completed snap", () => {
    assert.equal(resolveExplicitFocusTrigger(null, snapshot, null), null);
    assert.equal(resolveExplicitFocusTrigger(snapshot, { ...snapshot, overlayElement: {} as HTMLElement }, null), null);
    assert.equal(resolveExplicitFocusTrigger(snapshot, { ...snapshot, latitude: -6.3 }, null), null);
  });

  it("requests one post-settle focus for a selected pin or GPS preview without resetting the user-owned lock", () => {
    const settled = { ...snapshot, focusToken: 1 };
    assert.equal(resolveExplicitFocusTrigger(snapshot, settled, null), "settle");
    assert.equal(resolveExplicitFocusTrigger(snapshot, snapshot, null), null);
    assert.equal(resolveExplicitFocusTrigger(settled, settled, null), null);
    assert.equal(shouldRecenter("settle", { userOwned: false }), true);
    assert.equal(shouldRecenter("settle", { userOwned: true }), false);
    assert.equal(resolveExplicitFocusTrigger(snapshot, { ...settled, selectionToken: 1 }, null), "selection");
    assert.equal(resolveExplicitFocusTrigger(snapshot, { ...settled, autoGpsToken: 1 }, null), "app");
  });

  it("focuses a confirmed address even when its coordinates equal the old selection", () => {
    assert.equal(resolveExplicitFocusTrigger(snapshot, { ...snapshot, selectionToken: 1 }, null), "selection");
    assert.equal(resolveExplicitFocusTrigger(null, { ...snapshot, selectionToken: 1 }, "selection"), "selection");
  });

  it("treats initial GPS and pin recenter as distinct requests", () => {
    assert.equal(resolveExplicitFocusTrigger(snapshot, { ...snapshot, autoGpsToken: 1 }, null), "app");
    assert.equal(resolveExplicitFocusTrigger(snapshot, { ...snapshot, locateToken: 1 }, null), "locate");
  });
});
