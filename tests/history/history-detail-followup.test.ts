import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const root = process.cwd();
const detail = readFileSync(
  join(root, "components/history/HistoryDetail.tsx"),
  "utf8",
);

describe("history detail followup: zoom clearance and continuous connector", () => {
  it("zoom group bottom edge clears the intentional 40px card overlap on mobile", () => {
    assert.match(
      detail,
      /className="absolute bottom-12 left-3 z-\[1000\] md:bottom-3"/,
    );
    const mapHeight = 224;
    const cardOverlap = 40;
    const zoomBottomOffset = 48;
    const zoomGroupHeight = 91;
    const groupBottom = mapHeight - zoomBottomOffset;
    assert.ok(
      groupBottom <= mapHeight - cardOverlap,
      "group bottom must sit above the overlapping date card",
    );
    assert.ok(
      mapHeight - zoomBottomOffset - zoomGroupHeight >= 0,
      "group top must stay inside the visible map",
    );
  });

  it("desktop keeps the baseline bottom-3 placement with no card overlap", () => {
    assert.match(detail, /md:bottom-3/);
    assert.match(detail, /relative z-10 -mt-10 flex flex-col gap-5 md:mt-0/);
  });

  it("map wrapper isolation and native zoom disable remain intact", () => {
    assert.match(detail, /relative isolate overflow-hidden rounded-xl/);
    assert.match(detail, /zoomControl=\{false\}/);
  });

  it("timeline connector reaches across the 16px row gap so circles chain without breaks", () => {
    assert.match(detail, /<div className="flex flex-col gap-4 pl-2">/);
    assert.match(
      detail,
      /className="-mb-4 w-0\.5 flex-1 bg-border"/,
    );
  });

  it("no connector segment is emitted after the last stop", () => {
    assert.match(
      detail,
      /\{index < orderedStops\.length - 1 \? \(\s*<div\s*className="-mb-4/,
    );
  });

  it("card content order and affordances stay untouched by this followup", () => {
    assert.match(detail, /Pelanggan Dihapus/);
    assert.match(detail, /Perkiraan tiba/);
    assert.match(detail, /formatDistanceKm\(stop\.segmentDistanceMeters\)/);
    assert.match(
      detail,
      /flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold/,
    );
  });
});
