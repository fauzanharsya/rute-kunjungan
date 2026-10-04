import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

const listPage = read("app/(main)/riwayat/page.tsx");
const historyList = read("components/history/HistoryList.tsx");
const detailPage = read("app/(main)/riwayat/[routePlanId]/page.tsx");

describe("riwayat main tab has no top header (Followup 3)", () => {
  it("removes the top app bar and its back button entirely from the main list", () => {
    assert.equal(listPage.includes("TopAppBarSurface"), false);
    assert.equal(
      listPage.includes('title="Riwayat"'),
      false,
    );
    assert.equal(listPage.includes("onBack={() => router.push(\"/beranda\")}"), false);
    assert.match(listPage, /<AppShell showBottomNav width="wide" fullWidth>/);
  });

  it("shows the page title on the app canvas without a back control", () => {
    assert.match(
      listPage,
      /<h1 className="text-xl font-bold tracking-tight text-primary">\s*Riwayat\s*<\/h1>/,
    );
    assert.match(listPage, /Riwayat rencana kunjungan Anda/);
    assert.equal(listPage.includes("sr-only"), false);
    assert.equal(listPage.includes("onBack="), false);
  });

  it("desktop explicit Pilih stays hidden on mobile and Selesai shows on selection", () => {
    assert.match(
      listPage,
      /className="hidden h-10 items-center gap-1\.5[^"]*md:flex"/,
    );
    assert.match(listPage, /onClick=\{enterSelectionMode\}/);
    const selesaiWindow = listPage.match(/\{cancelSelection\}[\s\S]{0,400}?Selesai/);
    assert.ok(selesaiWindow);
    assert.equal(
      /className="[^"]*\bhidden\b/.test(selesaiWindow[0]),
      false,
    );
    assert.equal(
      listPage.match(/Selesai/g)?.length,
      1,
      "only one Selesai control should render",
    );
  });

  it("mobile long-press selection and all data callbacks remain wired", () => {
    assert.match(listPage, /onStartSelection=\{startSelection\}/);
    assert.match(listPage, /onToggleSelection=\{toggleSelection\}/);
    assert.match(listPage, /onSelectAll=\{handleSelectAll\}/);
    assert.match(listPage, /onDeleteSelected=\{\(\) => \{/);
    assert.match(listPage, /deleteHistory\(entry\.routePlanId\)/);
  });

  it("history list co-locates the page action with search without reserving new chrome", () => {
    assert.match(historyList, /action\?: React\.ReactNode;/);
    assert.match(historyList, /<div className="flex items-center gap-2">/);
    assert.match(historyList, /<div className="relative min-w-0 flex-1">/);
    assert.match(historyList, /\{action\}/);
    assert.match(historyList, /riwayat dipilih/);
  });

  it("detail screen keeps its own header and back behaviour", () => {
    assert.match(detailPage, /onBack=\{\(\) => router\.push\("\/riwayat"\)\}/);
  });
});
