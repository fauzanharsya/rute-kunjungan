import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const source = readFileSync(
  join(process.cwd(), "components/map/LocationPicker.tsx"),
  "utf8",
);

describe("location picker static pin (no pulsing halo)", () => {
  it("removes the animated green halo from the picker pin overlay", () => {
    assert.equal(source.includes("animate-ping"), false);
    assert.equal(source.includes("bg-primary/20"), false);
  });

  it("keeps the static center pin and its overlay container", () => {
    assert.match(
      source,
      /<div className="relative flex h-full flex-col items-center justify-center">\s*<MapPin className="h-10 w-10 text-primary drop-shadow-md" aria-hidden \/>/,
    );
  });

  it("keeps loading spinners, which are not the removed pulse", () => {
    assert.equal((source.match(/animate-spin/g) ?? []).length, 2);
  });
});
