import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { signInWithGoogle } from "@/lib/auth/client";

interface CapturedOAuthCall {
  provider: "google";
  options: { redirectTo: string };
}

function captureOAuthClient(
  capture: (call: CapturedOAuthCall) => void,
  error: unknown = null,
) {
  return {
    signInWithOAuth: async (credentials: CapturedOAuthCall) => {
      capture(credentials);
      return { error };
    },
  };
}

describe("signInWithGoogle", () => {
  it("uses the exact same-origin callback without a next param when omitted", async () => {
    let captured: CapturedOAuthCall | undefined;
    const result = await signInWithGoogle({
      origin: "https://app.example.com",
      authClient: captureOAuthClient((call) => {
        captured = call;
      }),
    });

    assert.deepEqual(result, { error: null });
    assert.deepEqual(captured, {
      provider: "google",
      options: {
        redirectTo: "https://app.example.com/auth/callback",
      },
    });
  });

  it("appends an allowlisted next path to the callback redirect", async () => {
    let captured: CapturedOAuthCall | undefined;
    const result = await signInWithGoogle({
      next: "/rute/baru?from=auth",
      origin: "https://app.example.com",
      authClient: captureOAuthClient((call) => {
        captured = call;
      }),
    });

    assert.equal(result.error, null);
    assert.deepEqual(captured?.options.redirectTo, new URL(
      "/auth/callback?next=%2Frute%2Fbaru%3Ffrom%3Dauth",
      "https://app.example.com",
    ).toString());
  });

  it("drops a non-allowlisted next path and keeps a bare callback", async () => {
    let captured: CapturedOAuthCall | undefined;
    await signInWithGoogle({
      next: "https://evil.test/phish",
      origin: "https://app.example.com",
      authClient: captureOAuthClient((call) => {
        captured = call;
      }),
    });

    assert.equal(captured?.options.redirectTo, "https://app.example.com/auth/callback");
  });

  it("forwards the provider error untouched", async () => {
    const providerError = new Error("provider oauth secret");
    let captured: CapturedOAuthCall | undefined;
    const result = await signInWithGoogle({
      origin: "https://app.example.com",
      authClient: captureOAuthClient((call) => {
        captured = call;
      }, providerError),
    });

    assert.equal(captured?.provider, "google");
    assert.equal(result.error, providerError);
  });

  it("surfaces the consistent browser-origin error without window", async () => {
    await assert.rejects(
      signInWithGoogle({
        authClient: captureOAuthClient(() => {
          throw new Error("auth client must not be reached");
        }),
      }),
      /Browser origin is unavailable/,
    );
  });
});
