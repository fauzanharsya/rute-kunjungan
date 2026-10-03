import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

const authForm = read("components/forms/AuthForm.tsx");
const shell = read("components/forms/AuthFormShell.tsx");
const recovery = read("components/forms/PasswordRecoveryForms.tsx");
const loginPage = read("app/(auth)/login/page.tsx");
const registerPage = read("app/(auth)/register/page.tsx");

describe("login screen has no back button", () => {
  it("auth form explicitly disables the shell back button for login and register", () => {
    assert.match(authForm, /showBack=\{false\}/);
    assert.equal(authForm.includes("showBack={isLogin}"), false);
  });

  it("shell keeps back button opt-in with a hidden default", () => {
    assert.match(shell, /showBack = false/);
    assert.match(shell, /\{showBack \? \(/);
  });

  it("password recovery screens still render their legitimate back buttons", () => {
    assert.equal((recovery.match(/showBack/g) ?? []).length, 2);
  });

  it("login and register entry pages keep their existing prop contracts untouched", () => {
    assert.match(loginPage, /backHref="\/"/);
    assert.match(registerPage, /backHref="\/"/);
    assert.equal(loginPage.includes("showBack"), false);
    assert.equal(registerPage.includes("showBack"), false);
  });
});
