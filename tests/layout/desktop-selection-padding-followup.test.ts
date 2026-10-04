import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

const pelanggan = read("app/(main)/pelanggan/page.tsx");
const riwayat = read("app/(main)/riwayat/page.tsx");
const settingsForm = read("components/settings/VehicleFuelSettingsForm.tsx");

function pilihClass(source: string): string {
  const match = source.match(/enterSelectionMode\}\s+className="([^"]+)"/);
  const value = match?.[1];
  if (typeof value !== "string") {
    throw new Error("enterSelectionMode button class should exist");
  }
  return value;
}

function selesaiClass(source: string): string {
  const match = source.match(/cancelSelection\}\s+className="([^"]+)"/);
  const value = match?.[1];
  if (typeof value !== "string") {
    throw new Error("cancelSelection button class should exist");
  }
  return value;
}

describe("desktop selection controls parity with pelanggan (followup 4)", () => {
  it("riwayat Pilih uses the exact same desktop button class as pelanggan", () => {
    const customerPilih = pilihClass(pelanggan);
    const historyPilih = pilihClass(riwayat);
    assert.equal(historyPilih, customerPilih);
    assert.match(customerPilih, /\bhidden\b/);
    assert.match(customerPilih, /flex-col/);
    assert.match(customerPilih, /md:flex/);
    assert.match(customerPilih, /md:w-16/);
  });

  it("both Pilih buttons share the vertical icon and label hierarchy", () => {
    for (const source of [pelanggan, riwayat]) {
      assert.match(
        source,
        /<CheckSquare className="h-6 w-6" aria-hidden \/>\s*<span className="text-xs font-semibold tracking-wide">Pilih<\/span>/,
      );
    }
  });

  it("Selesai keeps parity with pelanggan unchanged and visible on both breakpoints", () => {
    const customerSelesai = selesaiClass(pelanggan);
    assert.equal(selesaiClass(riwayat), customerSelesai);
    assert.equal(customerSelesai.includes("hidden"), false);
    assert.match(customerSelesai, /md:w-24/);
  });

  it("settings form keeps one unconditional 24px bottom gap at all viewports", () => {
    assert.match(settingsForm, /px-5 pt-4 pb-6"/);
    assert.equal(settingsForm.includes("md:pb-0"), false);
    assert.equal(settingsForm.includes("sm:pb-"), false);
  });
});
