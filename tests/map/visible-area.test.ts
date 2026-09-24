import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  getFocusPanOffset,
  getVisibleAreaCenter,
} from "@/lib/map/visible-area";
import {
  preferFocusTrigger,
  resolveExplicitFocusTrigger,
  resolveFocusTrigger,
  transitionPinCameraState,
  type FocusSnapshot,
} from "@/lib/map/focus-request";
import { shouldRecenter } from "@/lib/map/camera-ownership";

describe("visible area focus requests", () => {
  const initial: FocusSnapshot = {
    latitude: -6.2,
    longitude: 106.8,
    zoom: Number.NaN,
    focusToken: 0,
    locateToken: 0,
    overlayElement: null,
  };

  it("replays a canceled RAF without consuming the selection, then consumes it on execution", () => {
    let committed: FocusSnapshot | null = null;
    const selection = { ...initial, latitude: -6.3 };
    assert.equal(resolveFocusTrigger(committed, selection), "selection");
    assert.equal(resolveFocusTrigger(committed, selection), "selection");
    committed = selection;
    assert.equal(resolveFocusTrigger(committed, selection), null);
    assert.equal(resolveFocusTrigger(committed, { ...selection, longitude: 106.9 }), "selection");
  });

  it("retains selection or locate over a synchronous observer or window resize", () => {
    assert.equal(preferFocusTrigger("selection", "viewport"), "selection");
    assert.equal(preferFocusTrigger("locate", "viewport"), "locate");
    assert.equal(preferFocusTrigger("viewport", "selection"), "selection");
    assert.equal(preferFocusTrigger("settle", "viewport"), "settle");
  });

  it("allows a new selection under user ownership but not a settle or viewport", () => {
    const selected = { ...initial, latitude: -6.4, focusToken: 1 };
    assert.equal(resolveFocusTrigger(initial, selected), "selection");
    assert.equal(shouldRecenter("selection", { userOwned: true }), true);
    assert.equal(resolveFocusTrigger(initial, { ...initial, focusToken: 1 }), "settle");
    assert.equal(shouldRecenter("settle", { userOwned: true }), false);
    assert.equal(shouldRecenter("viewport", { userOwned: true }), false);
    assert.equal(shouldRecenter("locate", { userOwned: true }), true);
  });

  it("gives confirmed same-coordinate selections priority over a simultaneous drawer settle", () => {
    const selected = { ...initial, selectionToken: 1, focusToken: 1 };
    assert.equal(resolveFocusTrigger(initial, selected), "selection");
    assert.equal(preferFocusTrigger("settle", "selection"), "selection");
  });
});

describe("end point camera indication", () => {
  it("remains inactive without a valid endpoint or after a manual drag or zoom", () => {
    assert.equal(transitionPinCameraState("focus-requested", false, false), "inactive");
    assert.equal(transitionPinCameraState("focus-completed", true, true), "inactive");
    assert.equal(transitionPinCameraState("user-moved", true, false), "inactive");
  });

  it("activates only after initial, selection, recenter, or snap movement finishes", () => {
    assert.equal(transitionPinCameraState("focus-requested", true, false), "recentering");
    assert.equal(transitionPinCameraState("focus-completed", true, false), "active");
  });
});

describe("getVisibleAreaCenter", () => {
  it("returns the map center when there is no overlay", () => {
    const mapRect = {
      left: 0,
      top: 0,
      right: 390,
      bottom: 844,
      width: 390,
      height: 844,
    };
    assert.deepEqual(getVisibleAreaCenter(mapRect, null), {
      x: 195,
      y: 422,
    });
  });

  it("returns the map center when the overlay does not overlap the map", () => {
    const mapRect = {
      left: 0,
      top: 0,
      right: 390,
      bottom: 844,
      width: 390,
      height: 844,
    };
    const overlayRect = {
      left: 0,
      top: 900,
      right: 390,
      bottom: 1000,
      width: 390,
      height: 100,
    };
    assert.deepEqual(getVisibleAreaCenter(mapRect, overlayRect), {
      x: 195,
      y: 422,
    });
  });

  it("shifts the center upward when a bottom drawer overlaps the map", () => {
    const mapRect = {
      left: 0,
      top: 0,
      right: 390,
      bottom: 844,
      width: 390,
      height: 844,
    };
    const overlayRect = {
      left: 0,
      top: 420,
      right: 390,
      bottom: 844,
      width: 390,
      height: 424,
    };
    const center = getVisibleAreaCenter(mapRect, overlayRect);
    assert.ok(center.x === 195);
    assert.ok(Math.abs(center.y - 210) < 1);
  });

  it("clamps the overlay to the map bounds when it crosses the edge", () => {
    const mapRect = {
      left: 0,
      top: 0,
      right: 390,
      bottom: 844,
      width: 390,
      height: 844,
    };
    const overlayRect = {
      left: -20,
      top: 744,
      right: 410,
      bottom: 900,
      width: 430,
      height: 156,
    };
    const center = getVisibleAreaCenter(mapRect, overlayRect);
    assert.ok(center.x === 195);
    const visibleHeight = 844 - 100;
    assert.ok(Math.abs(center.y - visibleHeight / 2) < 1);
  });

  it("falls back to the map center for a zero-size map", () => {
    const mapRect = {
      left: 0,
      top: 0,
      right: 0,
      bottom: 0,
      width: 0,
      height: 0,
    };
    const overlayRect = {
      left: 0,
      top: 0,
      right: 100,
      bottom: 100,
      width: 100,
      height: 100,
    };
    assert.deepEqual(getVisibleAreaCenter(mapRect, overlayRect), {
      x: 0,
      y: 0,
    });
  });

  it("handles an L-shaped desktop overlay on the right side", () => {
    const mapRect = {
      left: 0,
      top: 0,
      right: 1920,
      bottom: 900,
      width: 1920,
      height: 900,
    };
    const overlayRect = {
      left: 1472,
      top: 20,
      right: 1920,
      bottom: 880,
      width: 448,
      height: 860,
    };
    const center = getVisibleAreaCenter(mapRect, overlayRect);
    assert.ok(center.y === 450);
    assert.ok(center.x < 960);
    assert.ok(center.x > 700);
  });

  it("falls back to the map center when the overlay covers the whole map", () => {
    const mapRect = {
      left: 0,
      top: 0,
      right: 390,
      bottom: 844,
      width: 390,
      height: 844,
    };
    const center = getVisibleAreaCenter(mapRect, mapRect);
    assert.deepEqual(center, { x: 195, y: 422 });
  });
});

describe("getFocusPanOffset", () => {
  it("returns the vector from the visible center to the marker", () => {
    const offset = getFocusPanOffset({ x: 195, y: 200 }, { x: 195, y: 210 }, { x: 0, y: 0 });
    assert.deepEqual(offset, { x: 0, y: -10 });
  });

  it("subtracts the camera adjustment from the offset", () => {
    const offset = getFocusPanOffset({ x: 195, y: 300 }, { x: 195, y: 210 }, { x: 10, y: 40 });
    assert.deepEqual(offset, { x: -10, y: 50 });
  });

  it("returns a zero offset when the marker sits on the visible center", () => {
    const offset = getFocusPanOffset({ x: 100, y: 100 }, { x: 100, y: 100 }, { x: 0, y: 0 });
    assert.deepEqual(offset, { x: 0, y: 0 });
  });
});

describe("explicit focus requests after a map remount", () => {
  const remounted: FocusSnapshot = {
    latitude: -6.2,
    longitude: 106.8,
    zoom: 17,
    focusToken: 0,
    locateToken: 0,
    selectionToken: 0,
    autoGpsToken: 0,
    overlayElement: null,
  };

  it("does not focus on a fresh mount where no token has advanced", () => {
    assert.equal(resolveExplicitFocusTrigger(null, remounted, null), null);
  });

  it("runs a drawer settle when only the settle token advanced after remount", () => {
    assert.equal(
      resolveExplicitFocusTrigger(null, { ...remounted, focusToken: 1 }, null),
      "settle",
    );
  });

  it("keeps an explicit initial request ahead of an advanced token", () => {
    assert.equal(
      resolveExplicitFocusTrigger(null, { ...remounted, focusToken: 3 }, "selection"),
      "selection",
    );
  });

  it("prefers a confirmed selection over a simultaneous settle", () => {
    assert.equal(
      resolveExplicitFocusTrigger(
        null,
        { ...remounted, selectionToken: 1, focusToken: 2 },
        null,
      ),
      "selection",
    );
  });

  it("compares tokens normally once a snapshot exists", () => {
    const committed = { ...remounted, focusToken: 1 };
    assert.equal(resolveExplicitFocusTrigger(committed, committed, null), null);
    assert.equal(
      resolveExplicitFocusTrigger(committed, { ...committed, focusToken: 2 }, null),
      "settle",
    );
  });
});
