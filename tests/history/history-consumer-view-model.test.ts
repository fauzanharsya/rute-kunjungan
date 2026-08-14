import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  getHistoryCustomerStops,
  isGhostCustomer,
  matchesHistorySearch,
} from "@/components/history/history-view-model";
import {
  createRouteResult,
  createRouteSummary,
} from "./route-history-test-fixtures";
import {
  createHistoryPreviewRequestKey,
  isHistoryPreviewLoading,
} from "@/components/history/use-history-detail-previews";

describe("history consumer view model", () => {
  it("keys previews by exact identity and deduplicated route ID sequence", () => {
    const base = createHistoryPreviewRequestKey("account:user-a", [
      "route-1",
      "route-1",
      "route-2",
    ]);

    assert.equal(
      base,
      createHistoryPreviewRequestKey("account:user-a", ["route-1", "route-2"]),
    );
    assert.notEqual(
      base,
      createHistoryPreviewRequestKey("account:user-b", ["route-1", "route-2"]),
    );
    assert.notEqual(
      base,
      createHistoryPreviewRequestKey("account:user-a", ["route-2", "route-1"]),
    );
    assert.notEqual(
      createHistoryPreviewRequestKey("guest:", ["route-1\u0000route-2"]),
      createHistoryPreviewRequestKey("guest:", ["route-1", "route-2"]),
    );
  });

  it("keeps previews loading while an identity is pending", () => {
    assert.equal(isHistoryPreviewLoading(1, false), true);
    assert.equal(isHistoryPreviewLoading(0, false), false);
    assert.equal(isHistoryPreviewLoading(1, true), false);
  });

  it("searches customer names and route snapshots without customer master data", () => {
    const detail = createRouteResult();
    detail.orderedStops.splice(1, 0, {
      id: "customer-stop",
      routePlanId: detail.routePlanId,
      orderIndex: 1,
      stopType: "customer",
      customerId: "customer-1",
      nameSnapshot: "Bengkel Berkah",
      addressSnapshot: "Jalan Melati",
      latitude: -6.205,
      longitude: 106.805,
      segmentDistanceMeters: 500,
      segmentDurationSeconds: 120,
    });
    detail.orderedStops[2]!.orderIndex = 2;

    assert.equal(matchesHistorySearch(createRouteSummary(), detail, "berkah"), true);
    assert.equal(matchesHistorySearch(createRouteSummary(), detail, "melati"), true);
    assert.equal(matchesHistorySearch(createRouteSummary(), detail, "tidak ada"), false);
    assert.equal(getHistoryCustomerStops(detail).length, 1);
  });

  it("marks a nullable customer reference as deleted while preserving its snapshot", () => {
    const detail = createRouteResult();
    const ghost = {
      ...detail.orderedStops[0]!,
      stopType: "customer" as const,
      customerId: null,
      nameSnapshot: "Pelanggan Lama",
    };

    assert.equal(isGhostCustomer(ghost), true);
    assert.equal(ghost.nameSnapshot, "Pelanggan Lama");
  });
});
