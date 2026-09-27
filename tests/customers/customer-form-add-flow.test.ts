import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  ADDRESS_NOT_FOUND_NOTICE,
  getFirstInvalidFieldKey,
  resolveConfirmedAddress,
} from "@/components/forms/CustomerForm";
import type { LocationPoint } from "@/types/domain";

function mapPoint(address: string): LocationPoint {
  return {
    label: address || "Lokasi Terpilih",
    address,
    latitude: -7.42,
    longitude: 109.24,
    source: "map",
  };
}

describe("customer form confirmed address", () => {
  it("autofills an empty address when reverse geocoding resolves", () => {
    const resolved = mapPoint("Jl. Sudirman No. 45, Purwokerto");
    const result = resolveConfirmedAddress("", "", resolved, true);

    assert.equal(result.address, resolved.address);
    assert.equal(result.autoFilledAddress, resolved.address);
    assert.equal(result.notice, null);
  });

  it("keeps the address empty and shows a notice when reverse geocoding fails", () => {
    const unresolved = mapPoint("-7.42, 109.24");
    const result = resolveConfirmedAddress("", "", unresolved, false);

    assert.equal(result.address, "");
    assert.equal(result.autoFilledAddress, "");
    assert.equal(result.notice, ADDRESS_NOT_FOUND_NOTICE);
    assert.doesNotMatch(result.address, /-7\.42/);
  });

  it("preserves a manually entered address when switching the location pin", () => {
    const resolved = mapPoint("Jl. Gatot Subroto No. 12");
    const result = resolveConfirmedAddress(
      "Alamat manual pengguna",
      "",
      resolved,
      true,
    );

    assert.equal(result.address, "Alamat manual pengguna");
    assert.equal(result.autoFilledAddress, "");
    assert.equal(result.notice, null);
  });

  it("refills a previously autofilled address from the new resolved pin", () => {
    const previous = mapPoint("Alamat lama dari pin");
    const next = mapPoint("Alamat baru dari pin");
    const result = resolveConfirmedAddress(previous.address, previous.address, next, true);

    assert.equal(result.address, next.address);
    assert.equal(result.autoFilledAddress, next.address);
    assert.equal(result.notice, null);
  });

  it("clears a previously autofilled address when the new pin fails to resolve", () => {
    const previous = mapPoint("Alamat lama dari pin");
    const unresolved = mapPoint("-7.42, 109.24");
    const result = resolveConfirmedAddress(
      previous.address,
      previous.address,
      unresolved,
      false,
    );

    assert.equal(result.address, "");
    assert.equal(result.autoFilledAddress, "");
    assert.equal(result.notice, ADDRESS_NOT_FOUND_NOTICE);
  });

  it("keeps a manual address untouched when the new pin fails to resolve", () => {
    const unresolved = mapPoint("-7.42, 109.24");
    const result = resolveConfirmedAddress(
      "Alamat manual pengguna",
      "",
      unresolved,
      false,
    );

    assert.equal(result.address, "Alamat manual pengguna");
    assert.equal(result.notice, null);
  });
});

describe("customer form first invalid field", () => {
  it("prioritizes name, then address, then location", () => {
    assert.equal(
      getFirstInvalidFieldKey({
        name: "Nama pelanggan wajib diisi.",
        address: "Alamat pelanggan wajib diisi.",
        location: "Pilih lokasi pelanggan di peta.",
      }),
      "name",
    );
    assert.equal(
      getFirstInvalidFieldKey({
        address: "Alamat pelanggan wajib diisi.",
        location: "Pilih lokasi pelanggan di peta.",
      }),
      "address",
    );
    assert.equal(
      getFirstInvalidFieldKey({
        location: "Pilih lokasi pelanggan di peta.",
      }),
      "location",
    );
  });

  it("returns null when there are no validation errors", () => {
    assert.equal(getFirstInvalidFieldKey({}), null);
  });
});
