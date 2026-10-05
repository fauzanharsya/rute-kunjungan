import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const pageSource = readFileSync(
  join(process.cwd(), "app/(main)/beranda/page.tsx"),
  "utf8",
);

describe("home greeting single-line ellipsis structure", () => {
  it("clips only the name span while prefix and bang stay unshrinkable", () => {
    assert.match(
      pageSource,
      /<span className="mr-1 shrink-0">Hai,<\/span>\s*<span className="min-w-0 truncate text-primary">\{greetingName\}<\/span>\s*<span className="shrink-0">!<\/span>/,
    );
  });

  it("gives the greeting text and header row the shrinking groundwork", () => {
    assert.match(pageSource, /<div className="flex min-w-0 flex-1 flex-col">/);
    assert.match(
      pageSource,
      /<div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-primary">/,
    );
  });

  it("keeps the greeting data name sourced from the identity helper without manual slicing", () => {
    assert.match(pageSource, /const greetingName = getHomeGreetingName\(\{/);
    assert.equal(
      /className="[^"]*"[^>]*>\s*\{greetingName\.(slice|substring)/.test(
        pageSource,
      ),
      false,
    );
  });

  it("uses ellipsis only: no overflow-wrap or word-break escape hatch in the greeting", () => {
    assert.equal(pageSource.includes("overflow-wrap"), false);
    assert.equal(pageSource.includes("break-words"), false);
    assert.equal(pageSource.includes("break-all"), false);
  });

  it("preserves existing greeting typography and color roles", () => {
    assert.match(
      pageSource,
      /<h1 className="flex text-lg font-bold tracking-tight text-foreground">/,
    );
    assert.match(pageSource, /text-primary">\{greetingName\}/);
  });
});
