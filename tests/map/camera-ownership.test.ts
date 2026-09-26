import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  clearAppCameraMove,
  createCameraOwnershipStore,
  markAppCameraMove,
  markUserCameraOwnership,
  rearmCameraFollow,
  shouldRecenter,
} from "@/lib/map/camera-ownership";

describe("camera ownership store", () => {
  it("starts app-controlled without an in-flight app move", () => {
    const store = createCameraOwnershipStore();
    assert.equal(store.userOwned, false);
    assert.equal(store.appMove, false);
  });

  it("marks user ownership when the user initiates a camera change", () => {
    const store = createCameraOwnershipStore();
    markUserCameraOwnership(store);
    assert.equal(store.userOwned, true);
    assert.equal(store.appMove, false);
  });

  it("clears a stale app-move flag when user ownership is taken", () => {
    const store = createCameraOwnershipStore();
    markAppCameraMove(store);
    markUserCameraOwnership(store);
    assert.equal(store.appMove, false);
    assert.equal(store.userOwned, true);
  });

  it("returns to app-controlled after rearm", () => {
    const store = createCameraOwnershipStore();
    markUserCameraOwnership(store);
    rearmCameraFollow(store);
    assert.equal(store.userOwned, false);
    assert.equal(store.appMove, false);
  });

  it("tracks and clears the app-move guard flag", () => {
    const store = createCameraOwnershipStore();
    markAppCameraMove(store);
    assert.equal(store.appMove, true);
    clearAppCameraMove(store);
    assert.equal(store.appMove, false);
  });
});

describe("shouldRecenter", () => {
  const appControlled = { userOwned: false };
  const userControlled = { userOwned: true };

  it("allows settle recenter while the app owns the camera", () => {
    assert.equal(shouldRecenter("settle", appControlled), true);
  });

  it("blocks settle recenter after the user takes camera ownership", () => {
    assert.equal(shouldRecenter("settle", userControlled), false);
  });

  it("always allows an explicit locate recenter", () => {
    assert.equal(shouldRecenter("locate", userControlled), true);
    assert.equal(shouldRecenter("locate", appControlled), true);
  });

  it("always allows an explicit selection recenter", () => {
    assert.equal(shouldRecenter("selection", userControlled), true);
    assert.equal(shouldRecenter("selection", appControlled), true);
  });

  it("blocks automatic recenter triggers while the user owns the camera", () => {
    assert.equal(shouldRecenter("app", userControlled), false);
    assert.equal(shouldRecenter("viewport", userControlled), false);
    assert.equal(shouldRecenter("app", appControlled), true);
    assert.equal(shouldRecenter("viewport", appControlled), true);
  });
});
