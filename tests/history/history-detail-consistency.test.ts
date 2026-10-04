import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

const historyDetail = read("components/history/HistoryDetail.tsx");
const routeResult = read("components/route/RouteResult.tsx");
const summary = read("components/route/RouteEstimateSummary.tsx");

describe("history detail consistency with route result summary", () => {
  it("history detail renders the shared estimate summary instead of compact tiles", () => {
    assert.match(historyDetail, /<RouteEstimateSummary estimate=\{estimate\} \/>/);
    assert.equal(historyDetail.includes("formatDurationCompact"), false);
    assert.equal(historyDetail.includes("formatRupiahCompact"), false);
    assert.equal(historyDetail.includes("MetricTile"), false);
  });

  it("route result composes the same shared summary without duplicating its markup", () => {
    assert.match(routeResult, /<RouteEstimateSummary/);
    assert.match(routeResult, /vehicleEditAction=\{/);
    assert.equal(routeResult.includes("Estimasi Biaya Operasional"), false);
    assert.match(summary, /Estimasi Biaya Operasional/);
  });

  it("summary protects numeric values from digit wrapping and hides stale fuel settings", () => {
    const guardedValues = summary.match(/tabular-nums whitespace-nowrap/g) ?? [];
    assert.ok(guardedValues.length >= 4);
    assert.match(summary, /hasFuelSettings/);
    assert.match(summary, /fuelConsumptionKmPerLiter !== undefined/);
  });

  it("history detail map uses modern isolated zoom controls with native zoom disabled", () => {
    assert.match(historyDetail, /zoomControl=\{false\}/);
    assert.match(historyDetail, /<MapZoomControls/);
    assert.match(historyDetail, /<MapController/);
    assert.match(
      historyDetail,
      /className="relative isolate overflow-hidden rounded-xl border border-border shadow-sm md:sticky md:top-20 md:self-start"/,
    );
  });

  it("history data affordances remain wired (delete, handoff, stop list)", () => {
    assert.match(historyDetail, /aria-label="Hapus riwayat"/);
    assert.match(historyDetail, /<GoogleMapsHandoff/);
    assert.match(historyDetail, /Daftar Kunjungan/);
  });
});
