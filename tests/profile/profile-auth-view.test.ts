import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { resolveProfileAuthView } from "@/components/profile/profile-auth-view";

describe("profile auth render model", () => {
  it("uses skeletons only while identity is loading", () => {
    assert.equal(resolveProfileAuthView("loading"), "skeleton");
    assert.equal(
      resolveProfileAuthView("authenticated-initializing"),
      "skeleton",
    );
  });

  it("keeps authenticated and anonymous presentation explicit", () => {
    assert.equal(resolveProfileAuthView("authenticated"), "account");
    assert.equal(resolveProfileAuthView("anonymous"), "guest");
  });

  it("fails closed for expired and verification-error identities", () => {
    assert.equal(resolveProfileAuthView("expired"), "expired");
    assert.equal(resolveProfileAuthView("error"), "error");
  });
});
