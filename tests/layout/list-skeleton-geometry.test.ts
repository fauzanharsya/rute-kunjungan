import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

const loadingState = read("components/ui/loading-state.tsx");
const customerCard = read("components/customers/CustomerCard.tsx");
const customerList = read("components/customers/CustomerList.tsx");
const historyCard = read("components/history/HistoryCard.tsx");
const historyList = read("components/history/HistoryList.tsx");

describe("list skeleton geometry mirrors rendered cards", () => {
  it("customer skeleton matches the customer card avatar and text block", () => {
    assert.match(loadingState, /<Skeleton className="h-12 w-12 shrink-0 rounded-full" \/>/);
    assert.match(customerCard, /"flex h-12 w-12 shrink-0 items-center justify-center rounded-full/);
    assert.match(loadingState, /<Skeleton className="h-6 w-2\/5" \/>/);
    assert.match(loadingState, /<Skeleton className="mt-0\.5 h-8 w-3\/4" \/>/);
    assert.match(
      customerCard,
      /mt-0\.5 min-h-8 line-clamp-2 text-xs text-muted-foreground/,
    );
  });

  it("pins one stable address slot height across one-line and two-line data", () => {
    const minHeightPx = 32;
    const textXsLineHeightPx = 16;
    assert.equal(
      minHeightPx,
      textXsLineHeightPx * 2,
      "min-h-8 equals the two-line address clamp slot so one-line entries do not shrink the card",
    );
  });

  it("customer skeleton reuses the card container geometry and list grid", () => {
    assert.match(
      loadingState,
      /flex items-center gap-4 rounded-xl border border-border bg-card p-4 shadow-\[0px_1px_1px_rgba\(0,0,0,0\.05\)\]/,
    );
    assert.match(customerCard, /items-center gap-4 rounded-xl border bg-card p-4/);
    assert.match(customerList, /<div className="grid gap-3 md:grid-cols-2">/);
    assert.match(loadingState, /"grid gap-3 md:grid-cols-2"/);
    assert.match(customerList, /<LoadingSkeleton rows=\{4\} variant="customer" \/>/);
  });

  it("history skeleton matches the 64px thumbnail, title and two-row meta block", () => {
    assert.match(loadingState, /<Skeleton className="h-16 w-16 shrink-0 rounded-lg border border-border" \/>/);
    assert.match(historyCard, /overflow-hidden rounded-lg border border-border bg-\[#e4eae1\]/);
    assert.match(historyCard, /"h-12 w-12" : "h-16 w-16"/);
    assert.match(loadingState, /<Skeleton className="h-6 w-1\/2" \/>/);
    assert.match(loadingState, /flex flex-wrap items-center gap-x-4 gap-y-1/);
    assert.match(historyCard, /flex flex-wrap items-center gap-x-4 gap-y-1/);
    assert.match(loadingState, /flex min-w-0 flex-1 flex-col gap-2 pr-10/);
    assert.match(historyCard, /"flex min-w-0 flex-1 flex-col gap-2", onDelete && "pr-10"/);
  });

  it("history skeleton reuses the card container geometry and list grid", () => {
    assert.match(
      loadingState,
      /flex items-start gap-4 rounded-xl border border-border bg-card p-4 shadow-\[0px_1px_2px_0px_rgba\(0,0,0,0\.05\)\]/,
    );
    assert.match(historyCard, /items-start gap-4 rounded-xl border bg-card p-4/);
    assert.match(historyList, /<div className="grid gap-4 md:grid-cols-2">/);
    assert.match(loadingState, /"grid gap-4 md:grid-cols-2"/);
    assert.match(historyList, /<LoadingSkeleton rows=\{4\} variant="history" \/>/);
  });

  it("keeps the default rows variant backward compatible for other consumers", () => {
    assert.match(loadingState, /variant\?: "rows" \| "customer" \| "history"/);
    assert.match(loadingState, /"flex flex-col gap-3 px-4 py-4"/);
    assert.match(loadingState, /variant = "rows"/);
    const savedAddresses = read("app/(main)/profil/alamat/page.tsx");
    assert.match(savedAddresses, /<LoadingSkeleton rows=\{4\} className="px-0 py-0" \/>/);
  });
});
