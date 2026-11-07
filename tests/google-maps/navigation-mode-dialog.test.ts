import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

const handoff = read("components/route/GoogleMapsHandoff.tsx");
const routeResult = read("components/route/RouteResult.tsx");
const historyDetail = read("components/history/HistoryDetail.tsx");
const contract = read("lib/google-maps/handoff.ts");

describe("navigation travel mode dialog", () => {
  it("contract requires an explicit travel mode with no default", () => {
    assert.match(contract, /travelMode: NavigationTravelMode,/);
    assert.match(contract, /travelmode/);
  });

  it("navigation url is built only from the mode captured at launch", () => {
    assert.match(handoff, /if \(!selectedStop \|\| travelMode === null\) return;/);
    assert.match(handoff, /const launchMode = travelMode;/);
    assert.match(handoff, /buildGoogleMapsNavigationUrl\(\s*\{[\s\S]*?\},\s*launchMode,\s*\)/);
  });

  it("mode chosen once is kept for the next stops of the same plan", () => {
    assert.match(handoff, /const travelMode = currentProgression\.travelMode;/);
    assert.match(
      handoff,
      /const setTravelMode = \(mode: NavigationTravelMode\) => \{\s*onProgressionChange\(\{ \.\.\.currentProgression, travelMode: mode \}\);/,
    );
    assert.equal(handoff.includes("setTravelMode(null)"), false);
    assert.equal(
      /window\.open\([\s\S]{0,220}buildGoogleMapsNavigationUrl/.test(handoff),
      true,
    );
    assert.match(handoff, /disabled=\{!selectedStop \|\| travelMode === null\}/);
  });

  it("navigate CTA stays disabled until a mode is chosen", () => {
    assert.match(handoff, /disabled=\{!selectedStop \|\| travelMode === null\}/);
  });

  it("stop and segment changes keep the chosen mode in the plan progression", () => {
    assert.match(handoff, /const selectStopAt = \(nextIndex: number\) => \{\s*onProgressionChange\(selectHandoffStop/);
    assert.match(handoff, /const chooseSegment = \(idx: number\) => \{\s*onProgressionChange\(\{\s*\.\.\.currentProgression,/);
  });

  it("mode picker is an accessible 44px radiogroup with keyboard transitions", () => {
    assert.match(handoff, /role="radiogroup"/);
    assert.match(handoff, /aria-checked=\{travelMode === "two-wheeler"\}/);
    assert.match(handoff, /aria-checked=\{travelMode === "driving"\}/);
    assert.match(handoff, /event\.key === "ArrowLeft" \|\| event\.key === "ArrowRight"/);
    assert.ok((handoff.match(/"flex h-11 items-center justify-center gap-2/g) ?? []).length === 2);
    assert.match(handoff, /Motor/);
    assert.match(handoff, /Mobil/);
  });

  it("disclaimer is grounded and does not claim native active mode", () => {
    assert.match(handoff, /Mode Motor hanya tersedia pada perangkat dan wilayah/);
    assert.match(handoff, /Periksa mode yang ditampilkan di Google Maps/);
    assert.equal(handoff.includes("sebagian besar ponsel"), false);
  });

  it("progression is persisted per plan in sessionStorage by both pages, not in the dialog", () => {
    assert.equal(handoff.includes("localStorage"), false);
    assert.equal(handoff.includes("sessionStorage"), false);
    const hook = read("hooks/use-handoff-progression.ts");
    assert.match(hook, /window\.sessionStorage/);
    assert.equal(hook.includes("localStorage"), false);
    assert.match(routeResult, /useHandoffProgression\(/);
    assert.match(read("app/(main)/riwayat/[routePlanId]/page.tsx"), /useHandoffProgression\(identity\)/);
  });

  it("segment preview and copy flows are not gated by travel mode", () => {
    assert.match(
      handoff,
      /const handlePreviewSegment = \(\) => \{\s*if \(!activeSegment\?\.url\) return;\s*window\.open\(activeSegment\.url/,
    );
    assert.equal(
      /handlePreviewSegment[\s\S]{0,160}travelMode/.test(handoff),
      false,
    );
  });

  it("both openers restore focus through onCloseAutoFocus", () => {
    assert.match(handoff, /restoreFocusRef\?: React\.RefObject<HTMLElement \| null>/);
    assert.match(handoff, /onCloseAutoFocus=\{\(event\) => \{/);
    assert.match(handoff, /event\.preventDefault\(\);\s*\n\s*target\.focus\(\)/);
    assert.match(routeResult, /ref=\{handoffOpenerRef\}/);
    assert.match(routeResult, /restoreFocusRef=\{handoffOpenerRef\}/);
    assert.match(historyDetail, /ref=\{handoffOpenerRef\}/);
    assert.match(historyDetail, /restoreFocusRef=\{handoffOpenerRef\}/);
  });

  it("shared dialog primitive is not modified by this lane", () => {
    const primitive = read("components/ui/dialog.tsx");
    assert.equal(primitive.includes("restoreFocus"), false);
    assert.equal(primitive.includes("travelMode"), false);
  });
});
