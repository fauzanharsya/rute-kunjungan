import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const root = process.cwd();
const pageSource = readFileSync(
  join(root, "app/(main)/profil/page.tsx"),
  "utf8",
);
const alertDialogPrimitive = readFileSync(
  join(root, "components/ui/alert-dialog.tsx"),
  "utf8",
);

describe("logout dialog mobile containment (profile page)", () => {
  it("overrides the content width and radius at the call site only", () => {
    assert.match(
      pageSource,
      /<AlertDialogContent className="w-\[calc\(100%-2rem\)\] rounded-2xl sm:w-full sm:rounded-2xl">/,
    );
  });

  it("leaves the shared alert-dialog primitive untouched for other consumers", () => {
    assert.match(
      alertDialogPrimitive,
      /grid w-full max-w-lg[^"]*sm:rounded-lg/,
    );
  });

  it("keeps guest and account dialog user copy unchanged", () => {
    assert.match(pageSource, /"Keluar dari Mode Tamu"/);
    assert.match(pageSource, /"Keluar dari Akun"/);
    assert.match(
      pageSource,
      /Semua data tamu akan dihapus dari perangkat ini dan tidak dapat dikembalikan\./,
    );
    assert.match(
      pageSource,
      /Apakah Anda yakin ingin keluar\? Anda dapat masuk kembali kapan saja\./,
    );
    assert.match(pageSource, /Batal/);
    assert.match(pageSource, /"Memproses\.\.\."/);
    assert.match(pageSource, /const logoutLabel = isGuest \? "Keluar dari Mode Tamu" : "Keluar";/);
  });

  it("renders one shared dialog for both guest and authenticated states", () => {
    assert.equal(
      (pageSource.match(/<AlertDialogContent/g) ?? []).length,
      1,
    );
  });
});
