import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { chooseCollisionMenuPlacement } from "@/lib/ui/menu-placement";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

const pelangganPage = read("app/(main)/pelanggan/page.tsx");
const customerList = read("components/customers/CustomerList.tsx");
const settingsForm = read("components/settings/VehicleFuelSettingsForm.tsx");
const customerMenu = read("components/customers/customer-action-menu.tsx");
const appShell = read("components/layout/AppShell.tsx");
const bottomNav = read("components/layout/BottomNav.tsx");
const actionBar = read("components/layout/ActionBarSurface.tsx");

describe("bottom content clearance", () => {
  it("pelanggan page adds the design 24px gap via the existing list className prop", () => {
    assert.match(pelangganPage, /className="pb-6"/);
    assert.match(
      customerList,
      /<div className=\{cn\("flex flex-col gap-4", className\)\}>/,
    );
  });

  it("settings form reserves the same 24px bottom gap at every viewport (user override)", () => {
    assert.match(
      settingsForm,
      /flex w-full max-w-xl flex-1 flex-col gap-6 px-5 pt-4 pb-6/,
    );
    assert.equal(settingsForm.includes("md:pb-0"), false);
    assert.match(
      actionBar,
      /sticky bottom-0 z-30/,
    );
  });

  it("bottom action menu flips above the fixed nav using measured rects", () => {
    const navTop = 759;
    const lowerLimit = navTop - 8;
    assert.equal(
      chooseCollisionMenuPlacement({
        triggerTop: 711,
        triggerBottom: 715,
        menuHeight: 88,
        upperBound: 8,
        lowerLimit,
        gap: 4,
      }),
      "above",
    );
  });

  it("first-card menus still open below because below fits", () => {
    assert.equal(
      chooseCollisionMenuPlacement({
        triggerTop: 206,
        triggerBottom: 210,
        menuHeight: 88,
        upperBound: 8,
        lowerLimit: 751,
        gap: 4,
      }),
      "below",
    );
  });

  it("when neither side fits fully the roomier side wins", () => {
    assert.equal(
      chooseCollisionMenuPlacement({
        triggerTop: 12,
        triggerBottom: 52,
        menuHeight: 88,
        upperBound: 8,
        lowerLimit: 100,
        gap: 4,
      }),
      "below",
    );
  });

  it("menu stays below the nav in stacking order and reacts to scroll and resize", () => {
    assert.match(customerMenu, /z-30/);
    assert.match(customerMenu, /placement === "above" \? "bottom-11" : "top-11"/);
    assert.match(customerMenu, /nav\[aria-label="Navigasi utama"\]/);
    assert.match(customerMenu, /window\.addEventListener\("scroll", compute, true\)/);
    assert.match(customerMenu, /window\.addEventListener\("resize", compute\)/);
  });

  it("single nav reservation stays owned by AppShell without double giant padding", () => {
    assert.equal(
      (
        appShell.match(/pb-\[calc\(84px\+env\(safe-area-inset-bottom\)\)\]/g) ?? []
      ).length,
      1,
    );
    assert.match(bottomNav, /h-\[84px\]/);
    assert.match(bottomNav, /-translate-y-3/);
  });

  it("no global shell or nav files were resized", () => {
    assert.equal(appShell.includes("pb-6"), false);
    assert.equal(bottomNav.includes("pb-6"), false);
    assert.equal(actionBar.includes("pb-6"), false);
  });
});
