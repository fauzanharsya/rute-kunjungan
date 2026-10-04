import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  applyVisibleSelectAll,
  getVisibleAddressIds,
  resolveBulkDeleteOutcome,
  toggleSelectedAddressId,
} from "@/lib/saved-addresses/selection";
import type { SavedAddress } from "@/types/domain";

function address(id: string): SavedAddress {
  return {
    id,
    label: `Alamat ${id}`,
    address: `Jl. Contoh ${id}`,
    latitude: -6.2,
    longitude: 106.8,
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
  };
}

describe("saved address selection helpers", () => {
  it("toggles a single id on and off", () => {
    const start = new Set(["a"]);
    assert.deepEqual(
      [...toggleSelectedAddressId(start, "b")].sort(),
      ["a", "b"],
    );
    assert.deepEqual([...toggleSelectedAddressId(start, "a")], []);
  });

  it("selects all visible ids when not everything visible is selected", () => {
    const current = new Set(["a"]);
    const next = applyVisibleSelectAll(current, ["a", "b", "c"]);
    assert.deepEqual([...next].sort(), ["a", "b", "c"]);
  });

  it("deselects all visible ids when everything visible is already selected", () => {
    const current = new Set(["a", "b", "c"]);
    const next = applyVisibleSelectAll(current, ["a", "b"]);
    assert.deepEqual([...next], ["c"]);
  });

  it("never drops selections that are outside the visible set", () => {
    const current = new Set(["hidden"]);
    assert.deepEqual(
      [...applyVisibleSelectAll(current, ["x", "y"])].sort(),
      ["hidden", "x", "y"],
    );
    assert.deepEqual(
      [...applyVisibleSelectAll(new Set(["hidden", "x", "y"]), ["x", "y"])],
      ["hidden"],
    );
  });

  it("clears the selection when the bulk delete fully succeeded", () => {
    const outcome = resolveBulkDeleteOutcome(
      new Set(["a", "b"]),
      new Set(),
    );
    assert.equal(outcome.allSucceeded, true);
    assert.equal(outcome.remainingSelectedIds.size, 0);
  });

  it("keeps only the failed ids selected on a partial delete failure", () => {
    const outcome = resolveBulkDeleteOutcome(
      new Set(["a", "b", "c"]),
      new Set(["b"]),
    );
    assert.equal(outcome.allSucceeded, false);
    assert.deepEqual([...outcome.remainingSelectedIds], ["b"]);
  });

  it("ignores failed ids that were never part of the selection", () => {
    const outcome = resolveBulkDeleteOutcome(new Set(["a"]), new Set(["z"]));
    assert.equal(outcome.allSucceeded, false);
    assert.deepEqual([...outcome.remainingSelectedIds], []);
  });

  it("maps visible addresses to their ids only", () => {
    assert.deepEqual(getVisibleAddressIds([address("a"), address("b")]), [
      "a",
      "b",
    ]);
    assert.deepEqual(getVisibleAddressIds([]), []);
  });
});
