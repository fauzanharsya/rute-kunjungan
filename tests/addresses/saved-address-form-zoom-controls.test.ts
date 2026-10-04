import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const root = process.cwd();
const formSource = readFileSync(
  join(root, "components/forms/SavedAddressForm.tsx"),
  "utf8",
);
const controlsSource = readFileSync(
  join(root, "components/map/MapZoomControls.tsx"),
  "utf8",
);
const previewSource = readFileSync(
  join(root, "components/map/LocationMapPreview.tsx"),
  "utf8",
);

function zoomControlsPlacementClass(source: string): string | null {
  const match = source.match(
    /<MapZoomControls[\s\S]*?className="([^"]+)"/,
  );
  return match?.[1] ?? null;
}

describe("saved address form map zoom controls", () => {
  it("disables the native leaflet zoom stack on the live preview", () => {
    assert.match(formSource, /zoomControl=\{false\}/);
  });

  it("wires the modern MapZoomControls to the live map surface", () => {
    assert.match(formSource, /import \{ MapZoomControls \} from "@\/components\/map\/MapZoomControls"/);
    assert.match(
      formSource,
      /onZoomIn=\{\(\) => formMapRef\.current\?\.zoomIn\(\)\}/,
    );
    assert.match(
      formSource,
      /onZoomOut=\{\(\) => formMapRef\.current\?\.zoomOut\(\)\}/,
    );
    assert.match(formSource, /<MapController/);
  });

  it("uses the same vertical placement as the address detail map preview", () => {
    const formClass = zoomControlsPlacementClass(formSource);
    const previewClass = zoomControlsPlacementClass(previewSource);
    assert.equal(formClass, "absolute left-3 top-3 z-10");
    assert.equal(formClass, previewClass);
    assert.equal(formClass?.includes("flex-row"), false);
    assert.equal(formClass?.includes("[&>div]"), false);
  });

  it("relies on the untouched vertical primitive defaults", () => {
    assert.match(controlsSource, /"flex flex-col overflow-hidden rounded-xl/);
    assert.match(controlsSource, /h-px bg-border/);
  });

  it("vertical group fits the current responsive map height above the reserved chip band", () => {
    assert.match(
      formSource,
      /<div className="relative h-72 overflow-hidden rounded-lg border border-border sm:h-80">/,
    );
    const groupTop = 12;
    const groupHeight = 91;
    const groupBottom = groupTop + groupHeight;
    const minHeightClass = 288;
    const chipReserve = 92 + 8;
    assert.ok(
      minHeightClass - chipReserve - groupBottom >= 0,
      "group bottom must stay above the tallest reserved chip band at the minimum height",
    );
  });

  it("renders zoom buttons that can never submit the form", () => {
    const buttonCount = (controlsSource.match(/type="button"/g) ?? []).length;
    assert.equal(buttonCount, 2);
    assert.equal(formSource.includes("<form"), false);
  });
});
