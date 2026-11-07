import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildGoogleMapsSegments } from "@/lib/google-maps/handoff";
import {
  getHandoffIdentity,
  getSegmentStopIndices,
  resolveHandoffProgression,
  selectHandoffStop,
  type HandoffProgression,
} from "@/lib/google-maps/handoff-progress";
import type { LocationPoint } from "@/types/domain";

function points(count: number): LocationPoint[] {
  return Array.from({ length: count }, (_, index) => ({
    label: `Titik ${index}`,
    address: `Alamat ${index}`,
    latitude: -6 + index / 100,
    longitude: 106 + index / 100,
    source: "manual" as const,
  }));
}

describe("progression handoff berdasarkan posisi", () => {
  it("memetakan sepuluh titik dalam satu segmen", () => {
    const segments = buildGoogleMapsSegments(points(10));
    assert.equal(segments.length, 1);
    assert.deepEqual(getSegmentStopIndices(segments, 10, 0), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it("memetakan sebelas titik dengan overlap pada indeks ke-9", () => {
    const segments = buildGoogleMapsSegments(points(11));
    assert.deepEqual(segments.map((_, index) => getSegmentStopIndices(segments, 11, index)), [
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
      [9, 10],
    ]);
    const candidateIndices = Array.from({ length: 10 }, (_, index) => index + 1);
    const initial = resolveHandoffProgression(null, "plan", 10, 2);
    const boundary = selectHandoffStop(initial, 8, candidateIndices, segments, 11);
    assert.equal(boundary.activeSegmentIndex, 0);
    assert.equal(selectHandoffStop({ ...boundary, activeSegmentIndex: 1 }, 8, candidateIndices, segments, 11).activeSegmentIndex, 1);
    assert.equal(selectHandoffStop(boundary, 9, candidateIndices, segments, 11).activeSegmentIndex, 1);
  });

  it("memetakan sembilan belas titik dalam dua segmen penuh", () => {
    const segments = buildGoogleMapsSegments(points(19));
    assert.deepEqual(segments.map((_, index) => getSegmentStopIndices(segments, 19, index)), [
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
      [9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
    ]);
  });

  it("memetakan dua puluh dua titik dengan batas segmen kedua pada indeks ke-18", () => {
    const segments = buildGoogleMapsSegments(points(22));
    assert.deepEqual(segments.map((_, index) => getSegmentStopIndices(segments, 22, index)), [
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
      [9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
      [18, 19, 20, 21],
    ]);
    const candidateIndices = Array.from({ length: 21 }, (_, index) => index + 1);
    const initial = resolveHandoffProgression(null, "plan", 21, 3);
    const boundary = selectHandoffStop({ ...initial, activeSegmentIndex: 1 }, 17, candidateIndices, segments, 22);
    assert.equal(boundary.activeSegmentIndex, 1);
    assert.equal(selectHandoffStop({ ...boundary, activeSegmentIndex: 2 }, 17, candidateIndices, segments, 22).activeSegmentIndex, 2);
    assert.equal(selectHandoffStop(boundary, 18, candidateIndices, segments, 22).activeSegmentIndex, 2);
  });

  it("memilih dua kunjungan berkoordinat sama sesuai urutan, bukan koordinat", () => {
    const route = points(19);
    route[9] = { ...route[9]!, latitude: route[0]!.latitude, longitude: route[0]!.longitude };
    route[14] = { ...route[14]!, latitude: route[2]!.latitude, longitude: route[2]!.longitude };
    const segments = buildGoogleMapsSegments(route);
    const selected = selectHandoffStop(
      resolveHandoffProgression(null, "plan", 18, 2),
      13,
      Array.from({ length: 18 }, (_, index) => index + 1),
      segments,
      route.length,
    );
    assert.equal(selected.selectedStopIndex, 13);
    assert.equal(selected.activeSegmentIndex, 1);
    assert.deepEqual(getSegmentStopIndices(segments, route.length, 1), [9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
    assert.equal(segments[0]?.destination, segments[1]?.origin);
    assert.equal(segments[0]?.origin.latitude, segments[1]?.origin.latitude);
  });

  it("menolak segmen yang terlalu panjang dan jumlah titik yang tak mencukupi", () => {
    const segments = buildGoogleMapsSegments(points(10));
    assert.deepEqual(getSegmentStopIndices(segments, 9, 0), []);
    assert.deepEqual(getSegmentStopIndices(segments, 10, 1), []);
    assert.deepEqual(getSegmentStopIndices([
      { ...segments[0]!, waypoints: points(9) },
    ], 11, 0), []);
  });

  it("tidak menganggap titik awal sebagai tujuan saat koordinat awal sama dengan akhir", () => {
    const route = points(2);
    route[1] = { ...route[1]!, latitude: route[0]!.latitude, longitude: route[0]!.longitude };
    const segments = buildGoogleMapsSegments(route);
    assert.deepEqual(getSegmentStopIndices(segments, route.length, 0), [0, 1]);
    const selected = selectHandoffStop(resolveHandoffProgression(null, "plan", 1, 1), 0, [1], segments, 2);
    assert.deepEqual(selected, { identity: "plan", selectedStopIndex: 0, activeSegmentIndex: 0, travelMode: null });
    assert.equal([1].indexOf(getSegmentStopIndices(segments, 2, 0)[0]!), -1);
    assert.equal([1].indexOf(getSegmentStopIndices(segments, 2, 0)[1]!), 0);
  });

  it("menjepit seleksi setelah daftar menyusut dan mengosongkan state saat identitas berubah", () => {
    const identityA = getHandoffIdentity("account:a", "plan-1");
    const identityB = getHandoffIdentity("account:b", "plan-1");
    const previous = { identity: identityA, selectedStopIndex: 9, activeSegmentIndex: 4, travelMode: "two-wheeler" as const };
    assert.deepEqual(resolveHandoffProgression(previous, identityA, 3, 2), {
      identity: identityA, selectedStopIndex: 2, activeSegmentIndex: 1, travelMode: "two-wheeler",
    });
    assert.deepEqual(resolveHandoffProgression(previous, identityB, 3, 2), {
      identity: identityB, selectedStopIndex: 0, activeSegmentIndex: 0, travelMode: null,
    });
    assert.deepEqual(resolveHandoffProgression(previous, getHandoffIdentity("account:a", "plan-2"), 0, 0), {
      identity: getHandoffIdentity("account:a", "plan-2"), selectedStopIndex: 0, activeSegmentIndex: 0, travelMode: null,
    });
  });

  it("mengingat moda perjalanan saat pindah titik dalam rencana yang sama", () => {
    const segments = buildGoogleMapsSegments(points(5));
    const initial = { ...resolveHandoffProgression(null, "plan", 4, 1), travelMode: "driving" as const };
    const next = selectHandoffStop(initial, 2, [1, 2, 3, 4], segments, 5);
    assert.equal(next.selectedStopIndex, 2);
    assert.equal(next.travelMode, "driving");
    assert.equal(resolveHandoffProgression(next, "plan", 4, 1).travelMode, "driving");
  });

  it("mengabaikan moda perjalanan yang tidak dikenal", () => {
    const corrupted = { identity: "plan", selectedStopIndex: 0, activeSegmentIndex: 0, travelMode: "walking" } as unknown as HandoffProgression;
    assert.equal(resolveHandoffProgression(corrupted, "plan", 3, 1).travelMode, null);
  });
});
