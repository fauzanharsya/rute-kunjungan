import assert from "node:assert";
import { describe, it } from "node:test";
import {
  validateCoordinatePair,
  validateRouteOptimizationInput,
} from "@/lib/validation/domain";
import { calculateRouteEstimate } from "@/lib/routes/estimates";
import {
  MAX_OPTIMIZE_CUSTOMERS,
  parseAccountOptimizeRequest,
} from "@/lib/routes/optimize-contract";

const validStartPoint = {
  label: "Toko",
  address: "Jl. Mawar No. 1",
  latitude: -6.2,
  longitude: 106.8,
  source: "gps" as const,
};

const validEndPoint = {
  label: "Gudang",
  address: "Jl. Melati No. 2",
  latitude: -6.21,
  longitude: 106.81,
  source: "search" as const,
};

const validCustomer = {
  id: "cust-1",
  name: "Budi",
  address: "Jl. Anggrek No. 3",
  latitude: -6.205,
  longitude: 106.805,
};

describe("coordinate validation", () => {
  it("rejects latitude out of range", () => {
    const error = validateCoordinatePair(95, 106.8);
    assert.ok(error);
    assert.strictEqual(error?.field, "latitude");
  });

  it("rejects longitude out of range", () => {
    const error = validateCoordinatePair(-6.2, 190);
    assert.ok(error);
    assert.strictEqual(error?.field, "longitude");
  });

  it("accepts valid coordinates", () => {
    const error = validateCoordinatePair(-6.2, 106.8);
    assert.strictEqual(error, undefined);
  });

  it("rejects non-finite coordinates", () => {
    assert.equal(
      validateCoordinatePair(Number.POSITIVE_INFINITY, 106.8)?.field,
      "latitude",
    );
    assert.equal(
      validateCoordinatePair(-6.2, Number.NEGATIVE_INFINITY)?.field,
      "longitude",
    );
  });
});

describe("route optimization input validation", () => {
  it("rejects missing start point", () => {
    const result = validateRouteOptimizationInput({
      startPoint: null as unknown as typeof validStartPoint,
      customers: [validCustomer],
      endPoint: validEndPoint,
    });
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some((e) => e.field.startsWith("startPoint")));
  });

  it("rejects missing end point", () => {
    const result = validateRouteOptimizationInput({
      startPoint: validStartPoint,
      customers: [validCustomer],
      endPoint: null as unknown as typeof validEndPoint,
    });
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some((e) => e.field.startsWith("endPoint")));
  });

  it("rejects zero customers", () => {
    const result = validateRouteOptimizationInput({
      startPoint: validStartPoint,
      customers: [],
      endPoint: validEndPoint,
    });
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some((e) => e.field === "customers"));
  });

  it("accepts one customer", () => {
    const result = validateRouteOptimizationInput({
      startPoint: validStartPoint,
      customers: [validCustomer],
      endPoint: validEndPoint,
    });
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.errors.length, 0);
  });

  it("rejects invalid customer coordinates", () => {
    const result = validateRouteOptimizationInput({
      startPoint: validStartPoint,
      customers: [{ ...validCustomer, latitude: 95 }],
      endPoint: validEndPoint,
    });
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some((e) => e.field.startsWith("customers[0]")));
  });
});

describe("account optimization request validation", () => {
  it("accepts the product limit and rejects customer IDs beyond it", () => {
    const request = {
      mode: "account",
      startPoint: validStartPoint,
      customerIds: Array.from(
        { length: MAX_OPTIMIZE_CUSTOMERS },
        (_, index) => `customer-${index}`,
      ),
      endPoint: validEndPoint,
    };

    assert.equal(parseAccountOptimizeRequest(request).valid, true);
    const overLimit = parseAccountOptimizeRequest({
      ...request,
      customerIds: [...request.customerIds, "customer-over-limit"],
    });
    assert.equal(overLimit.valid, false);
    assert.ok(
      !overLimit.valid &&
        overLimit.errors.some((error) => error.field === "customerIds"),
    );
  });
});

describe("fuel and cost estimates", () => {
  it("calculates fuel and cost for 45 km/l and Rp 10.000/l", () => {
    const estimate = calculateRouteEstimate(45000, 3600, 45, 10000);
    assert.strictEqual(estimate.totalDistanceMeters, 45000);
    assert.strictEqual(estimate.totalDurationSeconds, 3600);
    assert.strictEqual(estimate.estimatedFuelLiters, 1);
    assert.strictEqual(estimate.estimatedFuelCost, 10000);
  });

  it("returns zero fuel cost when fuel price is zero", () => {
    const estimate = calculateRouteEstimate(10000, 600, 10, 0);
    assert.strictEqual(estimate.estimatedFuelLiters, 1);
    assert.strictEqual(estimate.estimatedFuelCost, 0);
  });
});
