import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  ADDRESS_NOT_FOUND_NOTICE,
  resolveConfirmedAddress,
} from "@/components/forms/CustomerForm";
import type { LocationPoint } from "@/types/domain";

function resolvedPin(): LocationPoint {
  return {
    label: "Jl. Industri Raya No. 1",
    address: "Jl. Industri Raya No. 1, Jakarta Utara",
    latitude: -6.13,
    longitude: 106.87,
    source: "map",
  };
}

function unresolvedPin(): LocationPoint {
  return {
    label: "Lokasi Terpilih",
    address: "-6.13, 106.87",
    latitude: -6.13,
    longitude: 106.87,
    source: "map",
  };
}

describe("saved address form confirmed address", () => {
  it("autofills the address when the pin resolves", () => {
    const pin = resolvedPin();
    const result = resolveConfirmedAddress("", "", pin, true);

    assert.equal(result.address, pin.address);
    assert.equal(result.autoFilledAddress, pin.address);
    assert.equal(result.notice, null);
  });

  it("keeps the address empty with a manual-entry notice when the pin fails to resolve", () => {
    const result = resolveConfirmedAddress("", "", unresolvedPin(), false);

    assert.equal(result.address, "");
    assert.doesNotMatch(result.address, /-6\.13/);
    assert.equal(result.notice, ADDRESS_NOT_FOUND_NOTICE);
  });

  it("does not leave an old autofilled address attached to a new unresolved pin", () => {
    const previous = resolvedPin();
    const result = resolveConfirmedAddress(
      previous.address,
      previous.address,
      unresolvedPin(),
      false,
    );

    assert.equal(result.address, "");
    assert.equal(result.autoFilledAddress, "");
    assert.equal(result.notice, ADDRESS_NOT_FOUND_NOTICE);
  });

  it("preserves a manually entered address when changing the pin", () => {
    const result = resolveConfirmedAddress(
      "Alamat manual gudang",
      "",
      resolvedPin(),
      true,
    );

    assert.equal(result.address, "Alamat manual gudang");
    assert.equal(result.notice, null);
  });
});
