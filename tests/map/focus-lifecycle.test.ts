import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createFocusLifecycle,
  type FocusIdentity,
  type FocusMove,
  type FocusTerminal,
} from "@/lib/map/focus-lifecycle";
import { matchesPendingFocus } from "@/lib/map/focus-request";

const request = (
  trigger: FocusIdentity["trigger"],
  token: number,
  latitude = -6.2,
): FocusIdentity => ({
  trigger,
  token,
  latitude,
  longitude: 106.8,
  zoom: 17,
});

function createMapHarness() {
  const listeners = new Set<() => void>();
  const timers = new Set<() => void>();
  let position = "initial";
  const emit = () => {
    for (const listener of [...listeners]) listener();
  };
  const move = (target: string, animated = true): FocusMove => ({
    stop: () => emit(),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    start: () => {
      if (!animated) {
        position = target;
        emit();
      }
    },
    reached: () => position === target,
    animated,
    timeoutMs: 1500,
    scheduleTimeout: (callback) => {
      timers.add(callback);
      return () => { timers.delete(callback); };
    },
  });
  return {
    move,
    emit,
    finish: (target: string) => {
      position = target;
      emit();
    },
    expire: () => {
      for (const timer of [...timers]) timer();
    },
    get listenerCount() { return listeners.size; },
    get timerCount() { return timers.size; },
  };
}

describe("camera focus lifecycle", () => {
  it("keeps a waiting selection alive across an overlay ref update and resumes that generation", () => {
    const events: FocusTerminal[] = [];
    const lifecycle = createFocusLifecycle((event) => events.push(event));
    const map = createMapHarness();
    const selected = request("selection", 1);
    const generation = lifecycle.accept(selected, () => map.emit());
    assert.equal(lifecycle.getActive()?.started, false);
    assert.equal(lifecycle.accept(request("viewport", 0), () => map.emit()), null);
    assert.equal(lifecycle.getActive()?.generation, generation);
    lifecycle.start(generation!, map.move("selected"));
    map.finish("selected");
    assert.deepEqual(events, [{ request: selected, outcome: "completed" }]);
    assert.equal(lifecycle.takeDeferredLayout(), "viewport");
  });

  it("finishes selection once before applying the latest deferred drawer/viewport correction", () => {
    const events: FocusTerminal[] = [];
    const lifecycle = createFocusLifecycle((event) => events.push(event));
    const map = createMapHarness();
    const selected = request("selection", 1);
    const generation = lifecycle.accept(selected, () => map.emit());
    assert.notEqual(generation, null);
    lifecycle.start(generation!, map.move("selected"));
    assert.equal(lifecycle.accept(request("settle", 1), () => map.emit()), null);
    assert.equal(lifecycle.accept(request("viewport", 1), () => map.emit()), null);
    assert.equal(map.listenerCount, 1);
    map.finish("selected");
    assert.deepEqual(events, [{ request: selected, outcome: "completed" }]);
    assert.equal(lifecycle.takeDeferredLayout(), "settle");
    const layout = request("settle", 1);
    const layoutGeneration = lifecycle.accept(layout, () => map.emit());
    lifecycle.start(layoutGeneration!, map.move("latest-layout"));
    map.finish("latest-layout");
    assert.deepEqual(events[1], { request: layout, outcome: "completed" });
    assert.equal(map.listenerCount, 0);
    assert.equal(map.timerCount, 0);
  });

  it("cancels A once for a newer explicit B and never completes B on stop-old's synchronous moveend", () => {
    const events: FocusTerminal[] = [];
    const lifecycle = createFocusLifecycle((event) => events.push(event));
    const map = createMapHarness();
    const a = request("selection", 1);
    const b = request("locate", 2, -6.3);
    const aGeneration = lifecycle.accept(a, () => map.emit());
    lifecycle.start(aGeneration!, map.move("A"));
    const bGeneration = lifecycle.accept(b, () => map.emit());
    assert.deepEqual(events, [{ request: a, outcome: "cancelled", reason: "superseded" }]);
    assert.equal(matchesPendingFocus({ trigger: b.trigger, token: b.token }, a.trigger, a.token), false);
    assert.equal(matchesPendingFocus({ trigger: b.trigger, token: b.token }, b.trigger, b.token), true);
    assert.equal(map.listenerCount, 0);
    lifecycle.start(bGeneration!, map.move("B"));
    assert.equal(lifecycle.getActive()?.request, b);
    assert.equal(events.length, 1);
    assert.equal(lifecycle.complete(aGeneration!, true), false);
    map.finish("B");
    assert.deepEqual(events[1], { request: b, outcome: "completed" });
    assert.equal(events.length, 2);
  });

  it("prevents a late automatic GPS request from replacing a user selection", () => {
    const events: FocusTerminal[] = [];
    const lifecycle = createFocusLifecycle((event) => events.push(event));
    const map = createMapHarness();
    const selected = request("selection", 1);
    const generation = lifecycle.accept(selected, () => map.emit());
    lifecycle.start(generation!, map.move("selected"));
    const gps = request("app", 1, -6.4);
    assert.equal(lifecycle.accept(gps, () => map.emit()), null);
    assert.deepEqual(events, [{ request: gps, outcome: "cancelled", reason: "superseded" }]);
    assert.equal(lifecycle.getActive()?.request, selected);
  });

  it("terminates zero-size or missing-overlay retries after 60 attempts without a live frame", () => {
    const events: FocusTerminal[] = [];
    const lifecycle = createFocusLifecycle((event) => events.push(event));
    const generation = lifecycle.accept(request("selection", 1), () => undefined);
    const scheduled: Array<() => void> = [];
    const attempt = () => {
      if (lifecycle.retry(generation!, 60)) scheduled.push(attempt);
    };
    scheduled.push(attempt);
    let frames = 0;
    while (scheduled.length) {
      scheduled.shift()?.();
      frames += 1;
    }
    assert.equal(frames, 60);
    assert.equal(lifecycle.getActive(), null);
    assert.deepEqual(events, [{ request: request("selection", 1), outcome: "cancelled", reason: "timeout" }]);
    assert.equal(scheduled.length, 0);
  });

  it("cancels on user takeover and ignores a late moveend", () => {
    const events: FocusTerminal[] = [];
    const lifecycle = createFocusLifecycle((event) => events.push(event));
    const map = createMapHarness();
    const selection = request("selection", 1);
    const generation = lifecycle.accept(selection, () => map.emit());
    lifecycle.start(generation!, map.move("selected"));
    lifecycle.deferLayout("settle");
    assert.equal(lifecycle.cancel("user"), true);
    map.finish("selected");
    assert.deepEqual(events, [{ request: selection, outcome: "cancelled", reason: "user" }]);
    assert.equal(lifecycle.takeDeferredLayout(), null);
    assert.equal(map.listenerCount, 0);
  });

  it("completes no-op and synchronous reduced-motion moves once despite Strict Mode replay", () => {
    const events: FocusTerminal[] = [];
    const lifecycle = createFocusLifecycle((event) => events.push(event));
    const map = createMapHarness();
    const still = request("selection", 1);
    const generation = lifecycle.accept(still, () => map.emit());
    assert.equal(lifecycle.accept(still, () => map.emit()), generation);
    assert.equal(lifecycle.complete(generation!, true), true);
    assert.equal(lifecycle.complete(generation!, true), false);
    const next = request("locate", 2);
    const reduced = lifecycle.accept(next, () => map.emit());
    assert.equal(lifecycle.accept(next, () => map.emit()), reduced);
    lifecycle.start(reduced!, map.move("reduced", false));
    assert.equal(lifecycle.start(reduced!, map.move("reduced", false)), false);
    assert.deepEqual(events, [
      { request: still, outcome: "completed" },
      { request: next, outcome: "completed" },
    ]);
    assert.equal(map.listenerCount, 0);
    assert.equal(map.timerCount, 0);
  });

  it("rejects a moveend that does not reach its target and releases the pending request", () => {
    const events: FocusTerminal[] = [];
    const lifecycle = createFocusLifecycle((event) => events.push(event));
    const map = createMapHarness();
    const focus = request("selection", 1);
    const generation = lifecycle.accept(focus, () => map.emit());
    lifecycle.start(generation!, map.move("desired"));
    map.finish("wrong-target");
    assert.deepEqual(events, [{ request: focus, outcome: "cancelled", reason: "interrupted" }]);
    assert.equal(lifecycle.getActive(), null);
  });

  it("cancels an animation that never fires moveend on timeout", () => {
    const events: FocusTerminal[] = [];
    const lifecycle = createFocusLifecycle((event) => events.push(event));
    const map = createMapHarness();
    const focus = request("selection", 1);
    const generation = lifecycle.accept(focus, () => map.emit());
    lifecycle.start(generation!, map.move("desired"));
    map.expire();
    assert.deepEqual(events, [{ request: focus, outcome: "cancelled", reason: "timeout" }]);
    assert.equal(map.listenerCount, 0);
    assert.equal(map.timerCount, 0);
  });

  it("reports an accepted request's real unmount once without stopping a removed map", () => {
    const events: FocusTerminal[] = [];
    const lifecycle = createFocusLifecycle((event) => events.push(event));
    const map = createMapHarness();
    const focus = request("selection", 3);
    const generation = lifecycle.accept(focus, () => map.emit());
    lifecycle.start(generation!, map.move("desired"));
    assert.equal(lifecycle.cancel("unmount"), true);
    assert.equal(lifecycle.cancel("unmount"), false);
    map.finish("desired");
    assert.deepEqual(events, [{ request: focus, outcome: "cancelled", reason: "unmount" }]);
    assert.equal(map.listenerCount, 0);
  });
});
