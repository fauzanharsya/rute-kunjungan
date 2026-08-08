import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { fetchOsrmRoute } from "@/lib/osrm/client";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("fetchOsrmRoute", () => {
  it("requests and returns full GeoJSON LineString geometry", async () => {
    let requestedUrl: URL | undefined;
    globalThis.fetch = async (input) => {
      requestedUrl = new URL(input.toString());
      return new Response(
        JSON.stringify({
          code: "Ok",
          routes: [
            {
              distance: 1500,
              duration: 240,
              legs: [{ distance: 1500, duration: 240, steps: [] }],
              geometry: {
                type: "LineString",
                coordinates: [
                  [106.8, -6.2],
                  [106.81, -6.21],
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    const result = await fetchOsrmRoute(
      [
        { latitude: -6.2, longitude: 106.8 },
        { latitude: -6.21, longitude: 106.81 },
      ],
      "http://localhost:5000",
    );

    assert.strictEqual(requestedUrl?.searchParams.get("overview"), "full");
    assert.strictEqual(requestedUrl?.searchParams.get("geometries"), "geojson");
    assert.deepStrictEqual(result.routes[0]?.geometry, {
      type: "LineString",
      coordinates: [
        [106.8, -6.2],
        [106.81, -6.21],
      ],
    });
  });

  it("rejects missing route geometry", async () => {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          code: "Ok",
          routes: [{ distance: 1500, duration: 240, legs: [] }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    await assert.rejects(
      fetchOsrmRoute(
        [
          { latitude: -6.2, longitude: 106.8 },
          { latitude: -6.21, longitude: 106.81 },
        ],
        "http://localhost:5000",
      ),
      /Geometri rute dari OSRM tidak tersedia atau tidak valid/,
    );
  });

  it("rejects invalid LineString coordinates", async () => {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          code: "Ok",
          routes: [
            {
              distance: 1500,
              duration: 240,
              legs: [],
              geometry: {
                type: "LineString",
                coordinates: [
                  [181, -6.2],
                  [106.81, -6.21],
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    await assert.rejects(
      fetchOsrmRoute(
        [
          { latitude: -6.2, longitude: 106.8 },
          { latitude: -6.21, longitude: 106.81 },
        ],
        "http://localhost:5000",
      ),
      /Geometri rute dari OSRM tidak tersedia atau tidak valid/,
    );
  });
});
