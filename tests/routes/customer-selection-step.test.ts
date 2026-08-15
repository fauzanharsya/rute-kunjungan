import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  ensureCustomerSelected,
  updateCustomerSelection,
} from "@/components/route/CustomerSelectionStep";

describe("customer selection state", () => {
  it("keeps an already selected newly created customer selected", () => {
    const result = ensureCustomerSelected(
      ["customer-new"],
      "customer-new",
      new Set(["customer-new"]),
    );

    assert.deepEqual(result, {
      selectedIds: ["customer-new"],
      error: null,
    });
  });

  it("returns a limit error without changing the selection", () => {
    const selectedIds = Array.from({ length: 50 }, (_, index) => `customer-${index}`);
    const result = updateCustomerSelection(
      selectedIds,
      "customer-next",
      new Set([...selectedIds, "customer-next"]),
    );

    assert.deepEqual(result.selectedIds, selectedIds);
    assert.match(result.error ?? "", /Maksimal 50 pelanggan/);
  });
});
