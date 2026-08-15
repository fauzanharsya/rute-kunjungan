import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  shouldConfirmExplicitGpsResult,
  shouldRequestAutomaticLocationPreview,
} from "@/components/route/StartPointStep";

describe("start point automatic location preview", () => {
  it("requests a preview only when geolocation is supported and already granted", () => {
    assert.equal(shouldRequestAutomaticLocationPreview(true, "granted"), true);
    assert.equal(shouldRequestAutomaticLocationPreview(true, "prompt"), false);
    assert.equal(shouldRequestAutomaticLocationPreview(true, "denied"), false);
    assert.equal(shouldRequestAutomaticLocationPreview(true, null), false);
    assert.equal(shouldRequestAutomaticLocationPreview(false, "granted"), false);
  });

  it("does not confirm a passive preview as the selected start point", () => {
    const position = { latitude: -6.2088, longitude: 106.8456 };

    assert.equal(shouldConfirmExplicitGpsResult(false, position), false);
    assert.equal(shouldConfirmExplicitGpsResult(true, null), false);
    assert.equal(shouldConfirmExplicitGpsResult(true, position), true);
  });
});
