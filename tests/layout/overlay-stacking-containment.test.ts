import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const root = process.cwd();
const routeResultSource = readFileSync(
  join(root, "components/route/RouteResult.tsx"),
  "utf8",
);
const profileEditSource = readFileSync(
  join(root, "components/profile/ProfileEditForm.tsx"),
  "utf8",
);
const profileEditActionBarSource = readFileSync(
  join(root, "components/profile/ProfileEditActionBar.tsx"),
  "utf8",
);
const actionBarSurfaceSource = readFileSync(
  join(root, "components/layout/ActionBarSurface.tsx"),
  "utf8",
);
const mapShellSource = readFileSync(
  join(root, "components/map/MapShell.tsx"),
  "utf8",
);

describe("overlay stacking containment", () => {
  it("contains the route map zoom controls inside an isolated map wrapper context", () => {
    assert.match(
      routeResultSource,
      /className="relative isolate overflow-hidden rounded-xl md:sticky md:top-20 md:row-span-3"/,
    );
    assert.match(
      routeResultSource,
      /className="absolute bottom-3 left-3 z-\[1000\]"/,
    );
  });

  it("keeps the profile sticky action bar above field icons while scrolling", () => {
    assert.match(profileEditSource, /<ProfileEditActionBar>/);
    assert.match(
      profileEditActionBarSource,
      /<ActionBarSurface[\s\S]*width="compact"/,
    );
    assert.match(
      actionBarSurfaceSource,
      /"sticky bottom-0 z-30 w-full border-t border-border bg-card/,
    );
    assert.match(
      profileEditSource,
      /absolute left-3 top-1\/2 z-10 -translate-y-1\/2/,
    );
  });

  it("relies on the existing MapShell isolation invariant (shared primitive untouched)", () => {
    assert.match(
      mapShellSource,
      /"relative isolate overflow-hidden rounded-lg border border-border bg-card"/,
    );
  });
});
