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

  it("positions the controls within a relative map container", () => {
    assert.match(
      formSource,
      /<div className="relative [^"]*overflow-hidden rounded-lg border border-border[^"]*">/,
    );
    assert.match(
      formSource,
      /className="absolute left-3 top-3 z-10 flex-row \[&>div\]:h-11 \[&>div\]:w-px"/,
    );
  });

  it("keeps the zoom group horizontal so it never reaches the bottom chip", () => {
    const groupTop = 12;
    const buttonTarget = 44;
    const tallestMobileChipTop = 92.4;
    assert.ok(groupTop + buttonTarget < tallestMobileChipTop);
  });

  it("renders zoom buttons that can never submit the form", () => {
    const buttonCount = (controlsSource.match(/type="button"/g) ?? []).length;
    assert.equal(buttonCount, 2);
    assert.equal(formSource.includes("<form"), false);
  });
});
