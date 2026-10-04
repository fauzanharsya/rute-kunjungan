import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import {
  DEFAULT_MAP_FOOTER_INSET,
  MAP_PIN_TOP_INSET,
  computeMapFooterInset,
  computeMapPinCenterY,
  createPickerCamera,
  isLocationConfirmEnabled,
} from "@/components/map/LocationPicker";

describe("map picker focus geometry", () => {
  it("centers the pin inside the visible area between search and footer card", () => {
    const mapHeight = 800;
    const footerInset = 300;

    const centerY = computeMapPinCenterY(mapHeight, footerInset);
    const visibleMid =
      MAP_PIN_TOP_INSET + (mapHeight - MAP_PIN_TOP_INSET - footerInset) / 2;

    assert.equal(centerY, visibleMid);
    assert.ok(centerY > MAP_PIN_TOP_INSET);
    assert.ok(centerY < mapHeight - footerInset);
  });

  it("keeps the pin above the previous viewport-center placement", () => {
    const centerY = computeMapPinCenterY(800, 300);
    assert.ok(centerY < 800 / 2);
  });

  it("never places the pin above the search inset or below the footer", () => {
    assert.equal(computeMapPinCenterY(120, 100), MAP_PIN_TOP_INSET);
    const clamped = computeMapPinCenterY(100, 500);
    assert.equal(clamped, MAP_PIN_TOP_INSET);
  });

  it("adds card offset and gap to the measured footer card height", () => {
    assert.equal(computeMapFooterInset(212), 236);
    assert.equal(DEFAULT_MAP_FOOTER_INSET, computeMapFooterInset(224));
  });

  it("grows the footer inset with taller address text", () => {
    assert.ok(computeMapFooterInset(280) > computeMapFooterInset(160));
  });

  it("pins the footer info area to a constant three-line address slot", () => {
    const source = readFileSync(
      join(process.cwd(), "components/map/LocationPicker.tsx"),
      "utf8",
    );
    assert.match(source, /line-clamp-3/);
    assert.match(source, /h-\[3\.75rem\]/);
    assert.match(source, /mb-1 flex h-6 items-center gap-2/);
    assert.match(source, /Alamat lengkap/);
    assert.match(source, /overlayClassName="z-\[1200\]"/);
    assert.doesNotMatch(source, /DialogOverlay/);
  });
});

type Point = { lat: number; lng: number };

function createMap(deferred = false, emitMoveEndOnSetView = true) {
  let center: Point = { lat: -6.2088, lng: 106.8456 };
  let zoom = 14;
  let onMoveEnd: (point: Point) => void = () => undefined;
  const queued: Array<{ center: Point; zoom: number }> = [];
  const project = ([lat, lng]: [number, number]) => ({ x: lng * 100000, y: -lat * 100000 });
  const unproject = ([x, y]: [number, number]) => ({ lat: -y / 100000, lng: x / 100000 });
  const map = {
    getSize: () => ({ x: 390, y: 800 }),
    getCenter: () => center,
    getZoom: () => zoom,
    zoomIn: () => undefined,
    zoomOut: () => undefined,
    project,
    unproject,
    containerPointToLatLng: ([x, y]: [number, number]) => {
      const pixel = project([center.lat, center.lng]);
      return unproject([pixel.x + x - 195, pixel.y + y - 400]);
    },
    setView: (target: [number, number], nextZoom?: number, options?: { animate: boolean }) => {
      assert.equal(options?.animate, false);
      const rounded = unproject([
        Math.round(project(target).x),
        Math.round(project(target).y),
      ]);
      if (deferred) queued.push({ center: rounded, zoom: nextZoom ?? zoom });
      else {
        center = rounded;
        zoom = nextZoom ?? zoom;
        if (emitMoveEndOnSetView) onMoveEnd(center);
      }
    },
    flush: () => {
      const next = queued.shift();
      if (!next) return;
      center = next.center;
      zoom = next.zoom;
      onMoveEnd(center);
    },
    pan: (point: Point) => {
      center = point;
      onMoveEnd(center);
    },
    emitMoveEnd: () => onMoveEnd(center),
    listen: (handler: (point: Point) => void) => { onMoveEnd = handler; },
  };
  return map;
}

describe("map picker camera lifecycle", () => {
  it("disables confirmation during search focus, then enables it after settlement without reverse", () => {
    const map = createMap(true);
    const requests: Point[] = [];
    const readiness: boolean[] = [];
    let cameraReady = false;
    const camera = createPickerCamera(map, 248, (point) => requests.push(point), (ready) => {
      cameraReady = ready;
      readiness.push(ready);
    });
    map.listen(camera.onMoveEnd);
    assert.equal(isLocationConfirmEnabled(cameraReady, false, "", true), false);
    camera.initialize();
    assert.equal(cameraReady, true);

    const selected = { lat: -6.1754024, lng: 106.8271692 };
    camera.selectSearchResult(selected);
    assert.equal(cameraReady, false);
    assert.equal(isLocationConfirmEnabled(cameraReady, false, "Monumen Nasional", true), false);
    assert.equal(requests.length, 1);

    map.flush();
    assert.equal(cameraReady, true);
    assert.deepEqual(readiness, [true, false, true]);
    assert.deepEqual(camera.getSelected(), selected);
    assert.equal(isLocationConfirmEnabled(cameraReady, false, "Monumen Nasional", true), true);
    assert.equal(requests.length, 1);
  });

  it("keeps unresolved customer confirmation available after reverse failure but honors resolved-only mode", () => {
    assert.equal(isLocationConfirmEnabled(false, false, "", false), false);
    assert.equal(isLocationConfirmEnabled(true, true, "", false), false);
    assert.equal(isLocationConfirmEnabled(true, false, "", false), true);
    assert.equal(isLocationConfirmEnabled(true, false, "", true), false);
    assert.equal(isLocationConfirmEnabled(true, false, "Alamat terpilih", true), true);
  });

  it("queries the settled pin once on ready and retains exactly that point for confirmation", () => {
    const map = createMap();
    const requested: Point[] = [];
    const camera = createPickerCamera(map, 300, (point) => requested.push(point));
    map.listen(camera.onMoveEnd);
    camera.initialize({ lat: -6.213456789, lng: 106.834567891 });

    assert.equal(requested.length, 1);
    assert.deepEqual(camera.getSelected(), requested[0]);
    assert.deepEqual(camera.getPinPoint(), requested[0]);
    camera.onMoveEnd({ lat: -6.213454, lng: 106.83457 });
    assert.equal(requested.length, 1);
  });

  it("repositions the camera when the footer grows without changing selection or requesting again", () => {
    const map = createMap();
    const requested: Point[] = [];
    const camera = createPickerCamera(map, 248, (point) => requested.push(point));
    map.listen(camera.onMoveEnd);
    camera.initialize({ lat: -6.213456789, lng: 106.834567891 });
    const selected = camera.getSelected();
    camera.updateFooterInset(340);

    assert.equal(requested.length, 1);
    assert.deepEqual(camera.getSelected(), selected);
    const pin = camera.getPinPoint();
    assert.ok(Math.abs(pin.lat - selected!.lat) < 0.00001);
    assert.ok(Math.abs(pin.lng - selected!.lng) < 0.00001);

    map.pan({ lat: -6.3, lng: 106.9 });
    assert.equal(requested.length, 2);
    assert.deepEqual(camera.getSelected(), requested[1]);
  });

  it("preserves a searched address without reversing, while GPS reverses only its final pin", () => {
    const map = createMap();
    const requested: Point[] = [];
    const camera = createPickerCamera(map, 280, (point) => requested.push(point));
    map.listen(camera.onMoveEnd);
    camera.initialize();
    const search = { lat: -6.23456789, lng: 106.87654321 };
    camera.selectSearchResult(search);
    assert.deepEqual(camera.getSelected(), search);
    assert.equal(requested.length, 1);

    camera.selectGps({ lat: -6.27654321, lng: 106.81234567 });
    assert.equal(requested.length, 2);
    assert.deepEqual(camera.getSelected(), requested[1]);
    assert.deepEqual(camera.getPinPoint(), requested[1]);
  });

  it("starts a new opening with one request, independent of the previous camera", () => {
    const requests: Point[] = [];
    for (let i = 0; i < 2; i += 1) {
      const map = createMap();
      const camera = createPickerCamera(map, 248, (point) => requests.push(point));
      map.listen(camera.onMoveEnd);
      camera.initialize({ lat: -6.2, lng: 106.8 });
    }
    assert.equal(requests.length, 2);
    assert.deepEqual(requests[0], requests[1]);
  });

  it("restores a confirmed search location after unmount and reopen when moveend attaches after map ready", () => {
    const firstMap = createMap();
    const firstRequests: Point[] = [];
    const firstCamera = createPickerCamera(firstMap, 248, (point) => firstRequests.push(point));
    firstMap.listen(firstCamera.onMoveEnd);
    firstCamera.initialize();
    const result = { lat: -6.1754024, lng: 106.8271692 };
    firstCamera.selectSearchResult(result);
    const confirmed = firstCamera.getSelected();
    assert.deepEqual(confirmed, result);
    assert.equal(firstRequests.length, 1);

    const reopenedMap = createMap();
    const reopenedRequests: Point[] = [];
    const reopenedCamera = createPickerCamera(reopenedMap, 248, (point) => reopenedRequests.push(point));
    reopenedCamera.initialize(confirmed!);
    reopenedMap.listen(reopenedCamera.onMoveEnd);

    assert.equal(reopenedRequests.length, 1);
    reopenedMap.emitMoveEnd();
    assert.equal(reopenedRequests.length, 1);
    assert.equal(reopenedCamera.isSettled(), true);
    const restored = reopenedRequests[0]!;
    assert.deepEqual(reopenedCamera.getSelected(), restored);
    assert.ok(Math.abs(restored.lat - result.lat) < 0.00001);
    assert.ok(Math.abs(restored.lng - result.lng) < 0.00001);
    reopenedCamera.updateFooterInset(320);
    assert.equal(reopenedRequests.length, 1);
    assert.deepEqual(reopenedCamera.getSelected(), restored);
  });

  it("settles a quantized no-op focus without a moveend listener or a duplicate reverse", () => {
    const map = createMap(false, false);
    const requested: Point[] = [];
    const camera = createPickerCamera(map, 248, (point) => requested.push(point));
    camera.initialize({ lat: -6.20792, lng: 106.8456 });

    assert.equal(requested.length, 1);
    assert.equal(camera.isSettled(), true);
    assert.deepEqual(camera.getSelected(), requested[0]);
    map.listen(camera.onMoveEnd);
    map.emitMoveEnd();
    assert.equal(requested.length, 1);
    camera.updateFooterInset(320);
    assert.equal(requested.length, 1);
    assert.deepEqual(camera.getSelected(), requested[0]);
  });

  it("waits for asynchronous focus settlement and ignores a superseded moveend", () => {
    const map = createMap(true);
    const requested: Point[] = [];
    const camera = createPickerCamera(map, 248, (point) => requested.push(point));
    map.listen(camera.onMoveEnd);
    camera.initialize({ lat: -6.213456789, lng: 106.834567891 });
    assert.equal(requested.length, 0);
    assert.equal(camera.isSettled(), false);
    camera.updateFooterInset(340);
    map.flush();
    assert.equal(requested.length, 0);
    map.flush();
    assert.equal(requested.length, 1);
    assert.equal(camera.isSettled(), true);
    assert.deepEqual(camera.getSelected(), requested[0]);
    assert.deepEqual(camera.getPinPoint(), requested[0]);
  });

  it("does not reverse a deferred search focus and waits for GPS to settle", () => {
    const map = createMap(true);
    const requested: Point[] = [];
    const camera = createPickerCamera(map, 248, (point) => requested.push(point));
    map.listen(camera.onMoveEnd);
    camera.initialize();
    const search = { lat: -6.22, lng: 106.82 };
    camera.selectSearchResult(search);
    assert.equal(camera.isSettled(), false);
    map.flush();
    assert.equal(camera.isSettled(), true);
    assert.equal(requested.length, 1);
    assert.deepEqual(camera.getSelected(), search);

    camera.selectGps({ lat: -6.25, lng: 106.85 });
    assert.equal(requested.length, 1);
    map.flush();
    assert.equal(requested.length, 2);
    assert.deepEqual(camera.getSelected(), requested[1]);
  });
});
