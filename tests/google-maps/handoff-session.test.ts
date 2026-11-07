import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getHandoffIdentity } from "@/lib/google-maps/handoff-progress";
import {
  HANDOFF_SESSION_KEY,
  readHandoffProgression,
  writeHandoffProgression,
} from "@/lib/google-maps/handoff-session";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

const planA = getHandoffIdentity("guest", "plan-a");
const planB = getHandoffIdentity("guest", "plan-b");

describe("penyimpanan progres Google Maps per rencana", () => {
  it("mengembalikan null bila belum ada progres", () => {
    assert.equal(readHandoffProgression(memoryStorage(), planA), null);
  });

  it("menyimpan moda dan titik per rencana tanpa saling menimpa", () => {
    const storage = memoryStorage();
    assert.equal(writeHandoffProgression(storage, { identity: planA, selectedStopIndex: 2, activeSegmentIndex: 0, travelMode: "two-wheeler" }), true);
    assert.equal(writeHandoffProgression(storage, { identity: planB, selectedStopIndex: 0, activeSegmentIndex: 0, travelMode: "driving" }), true);
    assert.deepEqual(readHandoffProgression(storage, planA), {
      identity: planA, selectedStopIndex: 2, activeSegmentIndex: 0, travelMode: "two-wheeler",
    });
    assert.deepEqual(readHandoffProgression(storage, planB), {
      identity: planB, selectedStopIndex: 0, activeSegmentIndex: 0, travelMode: "driving",
    });
  });

  it("tidak membawa moda ke akun lain dengan rencana yang sama", () => {
    const storage = memoryStorage();
    writeHandoffProgression(storage, { identity: getHandoffIdentity("account:a", "plan-a"), selectedStopIndex: 1, activeSegmentIndex: 0, travelMode: "driving" });
    assert.equal(readHandoffProgression(storage, getHandoffIdentity("account:b", "plan-a")), null);
  });

  it("menyimpan moda yang belum dipilih sebagai null", () => {
    const storage = memoryStorage();
    writeHandoffProgression(storage, { identity: planA, selectedStopIndex: 1, activeSegmentIndex: 0, travelMode: null });
    assert.equal(readHandoffProgression(storage, planA)?.travelMode, null);
  });

  it("mengabaikan data rusak atau moda yang tidak dikenal", () => {
    assert.equal(readHandoffProgression(memoryStorage({ [HANDOFF_SESSION_KEY]: "{bukan json" }), planA), null);
    assert.equal(readHandoffProgression(memoryStorage({ [HANDOFF_SESSION_KEY]: "[]" }), planA), null);
    assert.equal(
      readHandoffProgression(memoryStorage({ [HANDOFF_SESSION_KEY]: JSON.stringify({ [planA]: { selectedStopIndex: -1, activeSegmentIndex: 0 } }) }), planA),
      null,
    );
    assert.equal(
      readHandoffProgression(memoryStorage({ [HANDOFF_SESSION_KEY]: JSON.stringify({ [planA]: { selectedStopIndex: 1, activeSegmentIndex: 0, travelMode: "walking" } }) }), planA)?.travelMode,
      null,
    );
  });

  it("tidak melempar error bila storage tidak bisa diakses", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    assert.equal(readHandoffProgression(broken, planA), null);
    assert.equal(writeHandoffProgression(broken, { identity: planA, selectedStopIndex: 0, activeSegmentIndex: 0, travelMode: "driving" }), false);
  });
});
