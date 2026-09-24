import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  shouldConfirmExplicitGpsResult,
} from "@/components/route/StartPointStep";
import {
  isStartPointContinueEnabled,
  resolveStartPointMapLocation,
} from "@/lib/routes/location-selection";

describe("start point automatic location preview", () => {
  it("does not confirm a passive preview as the selected start point", () => {
    const position = { latitude: -6.2088, longitude: 106.8456 };

    assert.equal(shouldConfirmExplicitGpsResult(false, position), false);
    assert.equal(shouldConfirmExplicitGpsResult(true, null), false);
    assert.equal(shouldConfirmExplicitGpsResult(true, position), true);
    assert.deepEqual(resolveStartPointMapLocation(null, position), position);
    assert.equal(isStartPointContinueEnabled(null, false), false);
  });
});
