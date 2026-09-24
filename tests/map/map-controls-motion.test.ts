import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  computeControlsOpacity,
  CONTROLS_TRANSITION,
  FADE_FRACTION,
  SNAP_TRANSITION,
  SNAP_TRANSITION_MS,
} from "@/lib/map/map-controls-motion";

const MEDIUM = 424;
const EXPANDED = 717;

describe("computeControlsOpacity", () => {
  it("keeps the controls fully opaque below the fade zone", () => {
    assert.equal(computeControlsOpacity(80, MEDIUM, EXPANDED), 1);
    assert.equal(computeControlsOpacity(MEDIUM, MEDIUM, EXPANDED), 1);
    assert.equal(computeControlsOpacity(500, MEDIUM, EXPANDED), 1);
  });

  it("fades over the last portion of the travel toward expanded", () => {
    const fadeStart = EXPANDED - FADE_FRACTION * (EXPANDED - MEDIUM);
    const midpoint = (fadeStart + EXPANDED) / 2;
    const opacity = computeControlsOpacity(midpoint, MEDIUM, EXPANDED);
    assert.ok(opacity > 0.4 && opacity < 0.6);
  });

  it("is fully transparent at the expanded snap", () => {
    assert.equal(computeControlsOpacity(EXPANDED, MEDIUM, EXPANDED), 0);
  });

  it("is fully transparent beyond the expanded snap", () => {
    assert.equal(computeControlsOpacity(EXPANDED + 40, MEDIUM, EXPANDED), 0);
  });

  it("stays opaque when medium and expanded coincide", () => {
    assert.equal(computeControlsOpacity(500, 500, 500), 1);
  });

  it("stays opaque when the fade fraction is invalid", () => {
    assert.equal(computeControlsOpacity(EXPANDED, MEDIUM, EXPANDED, 0), 1);
    assert.equal(computeControlsOpacity(EXPANDED, MEDIUM, EXPANDED, 1), 1);
  });

  it("is monotonic non-increasing as the drawer grows", () => {
    let previous = 1;
    const samples: number[] = [];
    for (let height = MEDIUM; height < EXPANDED; height += 8) {
      samples.push(height);
    }
    samples.push(EXPANDED);
    for (const height of samples) {
      const opacity = computeControlsOpacity(height, MEDIUM, EXPANDED);
      assert.ok(opacity <= previous + Number.EPSILON);
      previous = opacity;
    }
    assert.equal(previous, 0);
  });
});

describe("motion constants", () => {
  it("shares one timing and easing between the drawer and the controls", () => {
    assert.ok(SNAP_TRANSITION.startsWith("transform "));
    assert.ok(SNAP_TRANSITION.includes(`${SNAP_TRANSITION_MS}ms`));
    assert.ok(CONTROLS_TRANSITION.includes(`bottom ${SNAP_TRANSITION_MS}ms`));
    assert.ok(CONTROLS_TRANSITION.includes(`opacity ${SNAP_TRANSITION_MS}ms`));
    assert.ok(FADE_FRACTION > 0.14 && FADE_FRACTION < 0.21);
  });
});
