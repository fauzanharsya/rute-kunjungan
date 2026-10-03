import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  computeReverseSuggestionState,
  formatCoordinateFallbackAddress,
  isCoordinateOnlyAddress,
  resolveAddressDisplay,
  reverseRequestKey,
} from "@/lib/saved-addresses/address-display";

describe("saved address display helpers", () => {
  it("detects raw coordinate strings saved by the picker fallback", () => {
    assert.equal(isCoordinateOnlyAddress("-6.2088, 106.8456"), true);
    assert.equal(isCoordinateOnlyAddress("-6.2088,106.8456"), true);
    assert.equal(isCoordinateOnlyAddress("106.8456, -6.2088"), true);
    assert.equal(isCoordinateOnlyAddress("-6.2088° 106.8456°"), true);
    assert.equal(isCoordinateOnlyAddress("0, 0"), true);
  });

  it("treats missing or blank addresses as needing reverse display", () => {
    assert.equal(isCoordinateOnlyAddress(""), true);
    assert.equal(isCoordinateOnlyAddress("   "), true);
    assert.equal(isCoordinateOnlyAddress(null), true);
    assert.equal(isCoordinateOnlyAddress(undefined), true);
  });

  it("does not misclassify real addresses", () => {
    assert.equal(
      isCoordinateOnlyAddress("Jl. Merdeka No. 45, Purwokerto"),
      false,
    );
    assert.equal(isCoordinateOnlyAddress("Gudang 12, Kawasan Industri"), false);
    assert.equal(isCoordinateOnlyAddress("-6.2088"), false);
    assert.equal(isCoordinateOnlyAddress("45"), false);
  });

  it("prefers the resolved address, then a real saved address, then raw value", () => {
    assert.equal(
      resolveAddressDisplay({
        savedAddress: "-6.2088, 106.8456",
        resolvedAddress: "Jl. Sudirman No. 1",
        latitude: -6.2088,
        longitude: 106.8456,
      }),
      "Jl. Sudirman No. 1",
    );
    assert.equal(
      resolveAddressDisplay({
        savedAddress: "Jl. Sudirman No. 1",
        resolvedAddress: null,
        latitude: -6.2088,
        longitude: 106.8456,
      }),
      "Jl. Sudirman No. 1",
    );
    assert.equal(
      resolveAddressDisplay({
        savedAddress: "-6.2088, 106.8456",
        resolvedAddress: null,
        latitude: -6.2088,
        longitude: 106.8456,
      }),
      "-6.2088, 106.8456",
    );
  });

  it("never loses coordinates when the saved address is blank", () => {
    assert.equal(
      resolveAddressDisplay({
        savedAddress: "",
        resolvedAddress: "  ",
        latitude: -6.2088,
        longitude: 106.8456,
      }),
      formatCoordinateFallbackAddress(-6.2088, 106.8456),
    );
  });
});

describe("reverse suggestion state (current-coordinate ownership)", () => {
  const legacyField = "-6.1234, 106.2345";
  const storedKey = reverseRequestKey(-6.1234, 106.2345);
  const newKey = reverseRequestKey(-6.4, 106.7);

  it("suppresses the stale suggestion synchronously when a new point is selected", () => {
    const staleResult = { key: storedKey, address: "Jl. Lama No. 1" };
    const state = computeReverseSuggestionState({
      fieldAddress: legacyField,
      hasLocation: true,
      requestKey: newKey,
      result: staleResult,
    });
    assert.equal(state.shouldResolve, true);
    assert.equal(state.suggestion, null);
    assert.equal(state.resolving, true);
  });

  it("shows the suggestion only after the request for the current point completes", () => {
    const state = computeReverseSuggestionState({
      fieldAddress: legacyField,
      hasLocation: true,
      requestKey: newKey,
      result: { key: newKey, address: "Jl. Baru No. 7, Purwokerto" },
    });
    assert.equal(state.suggestion, "Jl. Baru No. 7, Purwokerto");
    assert.equal(state.resolving, false);
  });

  it("treats a failed current-point reverse as settled without a suggestion", () => {
    const state = computeReverseSuggestionState({
      fieldAddress: legacyField,
      hasLocation: true,
      requestKey: newKey,
      result: { key: newKey, address: null },
    });
    assert.equal(state.suggestion, null);
    assert.equal(state.resolving, false);
  });

  it("never activates for a real typed or adopted address", () => {
    const state = computeReverseSuggestionState({
      fieldAddress: "Jl. Baru No. 7, Purwokerto",
      hasLocation: true,
      requestKey: newKey,
      result: { key: newKey, address: "Alamat lain hasil reverse" },
    });
    assert.equal(state.shouldResolve, false);
    assert.equal(state.suggestion, null);
    assert.equal(state.resolving, false);
  });

  it("stays idle without a point or with a blank field", () => {
    assert.equal(
      computeReverseSuggestionState({
        fieldAddress: legacyField,
        hasLocation: false,
        requestKey: null,
        result: null,
      }).shouldResolve,
      false,
    );
    assert.equal(
      computeReverseSuggestionState({
        fieldAddress: "   ",
        hasLocation: true,
        requestKey: newKey,
        result: null,
      }).shouldResolve,
      false,
    );
  });
});
