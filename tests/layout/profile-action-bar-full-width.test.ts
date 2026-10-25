import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

const profileEditFormSource = read("components/profile/ProfileEditForm.tsx");
const profileEditActionBarSource = read(
  "components/profile/ProfileEditActionBar.tsx",
);
const actionBarSurfaceSource = read("components/layout/ActionBarSurface.tsx");
const shellWidthSource = read("components/layout/shell-width.ts");
const editProfilePageSource = read("app/(main)/profil/edit/page.tsx");
const dialogSource = read("components/ui/dialog.tsx");

describe("profile edit action bar full-bleed correction", () => {
  it("renders the form bar through the shared full-bleed ActionBarSurface", () => {
    assert.match(profileEditFormSource, /<ProfileEditActionBar>/);
    assert.match(
      profileEditActionBarSource,
      /<ActionBarSurface[\s\S]*width="compact"/,
    );
    assert.match(
      actionBarSurfaceSource,
      /"sticky bottom-0 z-30 w-full border-t border-border bg-card/,
    );
  });

  it("drops the negative-margin bar that was clipped at the constrained shell edge", () => {
    assert.equal(profileEditFormSource.includes("-mx-5"), false);
    assert.equal(editProfilePageSource.includes("-mx-5"), false);
    assert.match(
      profileEditFormSource,
      /<form className="flex flex-1 flex-col"/,
    );
    assert.match(editProfilePageSource, /<main className="flex flex-1 flex-col">/);
  });

  it("keeps the bar surface outside the max-width shell while content stays constrained", () => {
    assert.match(
      profileEditFormSource,
      /mx-auto flex w-full \$\{getShellWidthClass\("compact"\)\} flex-1 flex-col px-5 pb-6/,
    );
    assert.match(actionBarSurfaceSource, /"mx-auto w-full/);
    assert.match(actionBarSurfaceSource, /getShellWidthClass\(width\)/);
    assert.match(shellWidthSource, /compact: "max-w-md"/);
  });

  it("bounds the bar foreground without viewport-width or arbitrary giant classes", () => {
    assert.match(
      profileEditActionBarSource,
      /innerClassName="flex gap-3 px-5"/,
    );
    for (const source of [
      profileEditFormSource,
      profileEditActionBarSource,
      editProfilePageSource,
    ]) {
      assert.equal(source.includes("100vw"), false);
      assert.equal(source.includes("w-screen"), false);
    }
    assert.equal(profileEditActionBarSource.includes("max-w-"), false);
    assert.equal(
      actionBarSurfaceSource.includes("z-40") ||
        actionBarSurfaceSource.includes("z-50"),
      false,
    );
  });

  it("reserves safe-area bottom spacing once via the shared surface", () => {
    assert.match(
      actionBarSurfaceSource,
      /pb-\[calc\(1rem\+env\(safe-area-inset-bottom\)\)\]/,
    );
    assert.equal(profileEditActionBarSource.includes("env("), false);
    assert.equal(profileEditFormSource.includes("env("), false);
  });

  it("keeps Batal and Simpan callbacks, disabled and loading states intact", () => {
    assert.match(
      profileEditFormSource,
      /type="button"\s+variant="outline"[\s\S]*?onClick=\{onCancel\}\s+disabled=\{busy\}/,
    );
    assert.match(profileEditFormSource, /disabled=\{busy \|\| noChanges\}/);
    assert.match(profileEditFormSource, /busy \? "Menyimpan\.\.\." : "Simpan Perubahan"/);
    assert.match(profileEditFormSource, /h-12 flex-1/);
  });

  it("keeps the skeleton preview on the same full-bleed bar shell", () => {
    assert.match(editProfilePageSource, /<ProfileEditActionBar>/);
    assert.match(
      editProfilePageSource,
      /<Skeleton className="h-12 flex-1 rounded-lg" \/>/,
    );
  });

  it("keeps modal overlays above the z-30 bar surface and the z-[1000] map controls", () => {
    assert.match(dialogSource, /fixed inset-0 z-\[1200\]/);
    assert.match(dialogSource, /top-\[50%\] z-\[1210\]/);
  });
});
