import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { resolveSavedAddressReturnTarget } from "@/lib/saved-addresses/return-target";

describe("saved address return target", () => {
  it("allows only the management and route step targets", () => {
    assert.equal(resolveSavedAddressReturnTarget(null), "/profil/alamat");
    assert.equal(
      resolveSavedAddressReturnTarget("/rute/titik-awal"),
      "/rute/titik-awal",
    );
    assert.equal(
      resolveSavedAddressReturnTarget("/rute/titik-akhir"),
      "/rute/titik-akhir",
    );
  });

  it("rejects untrusted return targets", () => {
    assert.equal(resolveSavedAddressReturnTarget("/profil"), "/profil/alamat");
    assert.equal(
      resolveSavedAddressReturnTarget("/rute/titik-awal?next=/profil"),
      "/profil/alamat",
    );
    assert.equal(
      resolveSavedAddressReturnTarget("https://example.com"),
      "/profil/alamat",
    );
  });
});
