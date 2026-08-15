import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { validateProfileEdit } from "@/components/profile/profile-edit-validation";

describe("profile edit validation", () => {
  it("accepts a name-only update with empty password fields", () => {
    const result = validateProfileEdit({
      fullName: "  Dapur Sejahtera  ",
      currentPassword: "",
      newPassword: "",
      confirmNewPassword: "",
    });

    assert.deepEqual(result.errors, {});
    assert.equal(result.normalizedFullName, "Dapur Sejahtera");
    assert.equal(result.passwordRequested, false);
  });

  it("requires every password field when any password field is entered", () => {
    const result = validateProfileEdit({
      fullName: "Dapur Sejahtera",
      currentPassword: "",
      newPassword: "kata-sandi-baru",
      confirmNewPassword: "",
    });

    assert.equal(result.passwordRequested, true);
    assert.equal(result.errors.currentPassword, "Kata sandi saat ini wajib diisi.");
    assert.equal(
      result.errors.confirmNewPassword,
      "Konfirmasi kata sandi baru wajib diisi.",
    );
  });

  it("prevalidates name and password consistency together", () => {
    const result = validateProfileEdit({
      fullName: " ",
      currentPassword: "kata-sandi-lama",
      newPassword: "pendek",
      confirmNewPassword: "berbeda",
    });

    assert.equal(result.errors.fullName, "Nama lengkap wajib diisi.");
    assert.equal(result.errors.newPassword, "Kata sandi baru minimal 8 karakter.");
    assert.equal(
      result.errors.confirmNewPassword,
      "Konfirmasi kata sandi baru tidak cocok.",
    );
  });
});
