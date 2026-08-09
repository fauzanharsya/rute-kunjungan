import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isLatestSavedAddressListRequest,
  nextSavedAddressListRequestSequence,
} from "@/hooks/use-saved-addresses";

interface ListState {
  addresses: string[];
  error: string | null;
  loading: boolean;
}

function applySuccess(
  state: ListState,
  requestSequence: number,
  currentSequence: number,
  addresses: string[],
): void {
  if (!isLatestSavedAddressListRequest(requestSequence, currentSequence)) {
    return;
  }

  state.addresses = addresses;
  state.loading = false;
}

function applyFailure(
  state: ListState,
  requestSequence: number,
  currentSequence: number,
  error: string,
): void {
  if (!isLatestSavedAddressListRequest(requestSequence, currentSequence)) {
    return;
  }

  state.error = error;
  state.loading = false;
}

function makeMutationAuthoritative(
  state: ListState,
  currentSequence: number,
  mutate: (addresses: string[]) => string[],
): number {
  const nextSequence = nextSavedAddressListRequestSequence(currentSequence);
  state.error = null;
  state.loading = false;
  state.addresses = mutate(state.addresses);
  return nextSequence;
}

describe("saved address list request order", () => {
  it("prevents an older success from overwriting a newer list result", () => {
    const state: ListState = {
      addresses: [],
      error: null,
      loading: true,
    };
    const initialRequest = 1;
    const retryRequest = 2;
    const currentSequence = retryRequest;

    applySuccess(state, retryRequest, currentSequence, ["newer"]);
    applySuccess(state, initialRequest, currentSequence, ["older"]);

    assert.deepEqual(state, {
      addresses: ["newer"],
      error: null,
      loading: false,
    });
  });

  it("prevents an older failure and completion from replacing newer state", () => {
    const state: ListState = {
      addresses: [],
      error: null,
      loading: true,
    };
    const initialRequest = 4;
    const retryRequest = 5;
    const currentSequence = retryRequest;

    applyFailure(state, initialRequest, currentSequence, "older failure");

    assert.deepEqual(state, {
      addresses: [],
      error: null,
      loading: true,
    });

    applySuccess(state, retryRequest, currentSequence, ["newer"]);

    assert.deepEqual(state, {
      addresses: ["newer"],
      error: null,
      loading: false,
    });
  });

  for (const mutation of [
    {
      name: "add",
      initial: ["existing"],
      apply: (addresses: string[]) => ["added", ...addresses],
      expected: ["added", "existing"],
    },
    {
      name: "update",
      initial: ["old"],
      apply: (addresses: string[]) =>
        addresses.map((address) => (address === "old" ? "updated" : address)),
      expected: ["updated"],
    },
    {
      name: "delete",
      initial: ["keep", "delete"],
      apply: (addresses: string[]) =>
        addresses.filter((address) => address !== "delete"),
      expected: ["keep"],
    },
  ]) {
    it(`makes successful ${mutation.name} authoritative over an older list`, () => {
      const state: ListState = {
        addresses: mutation.initial,
        error: null,
        loading: true,
      };
      const oldListRequest = 10;
      let currentSequence = oldListRequest;

      currentSequence = makeMutationAuthoritative(
        state,
        currentSequence,
        mutation.apply,
      );
      applySuccess(state, oldListRequest, currentSequence, ["stale success"]);
      applyFailure(state, oldListRequest, currentSequence, "stale failure");

      assert.deepEqual(state, {
        addresses: mutation.expected,
        error: null,
        loading: false,
      });
    });
  }

  it("applies the current list after a mutation error leaves its sequence unchanged", () => {
    const state: ListState = {
      addresses: ["existing"],
      error: "mutation failed",
      loading: true,
    };
    const listRequest = 20;
    const currentSequence = listRequest;

    applySuccess(state, listRequest, currentSequence, ["listed"]);

    assert.deepEqual(state, {
      addresses: ["listed"],
      error: "mutation failed",
      loading: false,
    });
  });

  it("allows a genuinely newer list to own loading after a mutation", () => {
    const state: ListState = {
      addresses: ["existing"],
      error: null,
      loading: true,
    };
    const oldListRequest = 30;
    let currentSequence = makeMutationAuthoritative(
      state,
      oldListRequest,
      (addresses) => ["added", ...addresses],
    );

    currentSequence = nextSavedAddressListRequestSequence(currentSequence);
    const newerListRequest = currentSequence;
    state.loading = true;
    applySuccess(state, oldListRequest, currentSequence, ["stale"]);

    assert.equal(state.loading, true);
    assert.deepEqual(state.addresses, ["added", "existing"]);

    applySuccess(state, newerListRequest, currentSequence, ["new list"]);

    assert.deepEqual(state, {
      addresses: ["new list"],
      error: null,
      loading: false,
    });
  });
});
