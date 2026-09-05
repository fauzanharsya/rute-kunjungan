import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextRequest } from "next/server";

import {
  handleRecoveryCallback,
  type RecoveryCallbackDependencies,
} from "@/app/auth/callback/recovery/route";

const callbackUrl = "https://app.example.com/auth/callback/recovery";

function assertPrivateRedirect(response: Response, expectedLocation: string): void {
  assert.equal(response.status, 307);
  assert.equal(response.headers.get("location"), expectedLocation);
  assert.equal(
    response.headers.get("cache-control"),
    "private, no-store, max-age=0",
  );
  assert.equal(response.headers.get("pragma"), "no-cache");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
}

describe("password recovery callback", () => {
  it("rejects a missing code without creating an auth client", async () => {
    let createCalls = 0;
    const dependencies: RecoveryCallbackDependencies = {
      createAuthClient: async () => {
        createCalls += 1;
        throw new Error("must not be called");
      },
    };

    const response = await handleRecoveryCallback(
      new NextRequest(callbackUrl),
      dependencies,
    );

    assertPrivateRedirect(
      response,
      "https://app.example.com/forgot-password?status=invalid",
    );
    assert.equal(createCalls, 0);
  });

  it("rejects an exchange failure without exposing provider details", async () => {
    let verificationCalls = 0;
    const dependencies: RecoveryCallbackDependencies = {
      createAuthClient: async () => ({
        exchangeCodeForSession: async () => ({
          error: new Error("expired provider code secret"),
        }),
        getUser: async () => {
          verificationCalls += 1;
          return { data: { user: null }, error: null };
        },
      }),
    };

    const response = await handleRecoveryCallback(
      new NextRequest(`${callbackUrl}?code=expired-secret`),
      dependencies,
    );

    assertPrivateRedirect(
      response,
      "https://app.example.com/forgot-password?status=invalid",
    );
    assert.equal(verificationCalls, 0);
    assert.equal(response.headers.get("location")?.includes("secret"), false);
  });

  it("rejects a failed or missing verified user", async () => {
    for (const verification of [
      { data: { user: null }, error: null },
      {
        data: { user: null },
        error: new Error("provider verification secret"),
      },
    ]) {
      const response = await handleRecoveryCallback(
        new NextRequest(`${callbackUrl}?code=valid-code`),
        {
          createAuthClient: async () => ({
            exchangeCodeForSession: async () => ({ error: null }),
            getUser: async () => verification,
          }),
        },
      );

      assertPrivateRedirect(
        response,
        "https://app.example.com/forgot-password?status=invalid",
      );
    }
  });

  it("redirects a verified recovery session to the fixed reset route", async () => {
    const calls: string[] = [];
    const response = await handleRecoveryCallback(
      new NextRequest(
        `${callbackUrl}?code=valid-code&next=https://evil.example/reset`,
      ),
      {
        createAuthClient: async () => ({
          exchangeCodeForSession: async (code) => {
            calls.push(`exchange:${code}`);
            return { error: null };
          },
          getUser: async () => {
            calls.push("verify");
            return { data: { user: { id: "user-a" } }, error: null };
          },
        }),
      },
    );

    assertPrivateRedirect(
      response,
      "https://app.example.com/reset-password",
    );
    assert.deepEqual(calls, ["exchange:valid-code", "verify"]);
    assert.equal(response.headers.get("location")?.includes("evil"), false);
  });

  it("contains rejected exchange and verification calls", async () => {
    for (const failingMethod of ["exchange", "verify"] as const) {
      const response = await handleRecoveryCallback(
        new NextRequest(`${callbackUrl}?code=valid-code`),
        {
          createAuthClient: async () => ({
            exchangeCodeForSession: async () => {
              if (failingMethod === "exchange") {
                throw new Error("provider exchange secret");
              }
              return { error: null };
            },
            getUser: async () => {
              if (failingMethod === "verify") {
                throw new Error("provider verification secret");
              }
              return { data: { user: { id: "user-a" } }, error: null };
            },
          }),
        },
      );

      assertPrivateRedirect(
        response,
        "https://app.example.com/forgot-password?status=invalid",
      );
    }
  });
});
