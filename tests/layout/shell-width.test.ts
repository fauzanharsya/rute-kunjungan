import assert from "node:assert/strict";
import test from "node:test";

import {
  getShellWidthClass,
  SHELL_WIDTH_CLASS,
} from "../../components/layout/shell-width";

test("maps semantic shell roles to the intended responsive max widths", () => {
  assert.deepEqual(SHELL_WIDTH_CLASS, {
    compact: "max-w-md",
    form: "max-w-xl",
    standard: "max-w-2xl",
    wide: "max-w-5xl",
  });
  assert.equal(getShellWidthClass("form"), "max-w-xl");
  assert.equal(getShellWidthClass("wide"), "max-w-5xl");
});
