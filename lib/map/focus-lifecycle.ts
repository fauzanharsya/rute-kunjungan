import type { CameraRecenterTrigger } from "@/lib/map/camera-ownership";

export type FocusCancellationReason =
  | "superseded"
  | "user"
  | "timeout"
  | "unmount"
  | "interrupted";

export interface FocusIdentity {
  trigger: CameraRecenterTrigger;
  token: number;
  latitude: number;
  longitude: number;
  zoom: number;
}

export type FocusTerminal =
  | { request: FocusIdentity; outcome: "completed" }
  | { request: FocusIdentity; outcome: "cancelled"; reason: FocusCancellationReason };

export interface FocusMove {
  stop: () => void;
  subscribe: (onEnd: () => void) => () => void;
  start: () => void;
  reached: () => boolean;
  animated: boolean;
  timeoutMs: number;
  scheduleTimeout: (callback: () => void, ms: number) => () => void;
}

interface ActiveFocus {
  request: FocusIdentity;
  generation: number;
  retries: number;
  started: boolean;
  cleanup: (() => void) | null;
  stop: (() => void) | null;
}

const isExplicit = (trigger: CameraRecenterTrigger) =>
  trigger === "selection" || trigger === "locate" || trigger === "app";

export function createFocusLifecycle(onTerminal: (event: FocusTerminal) => void = () => undefined) {
  let notify = onTerminal;
  let active: ActiveFocus | null = null;
  let generation = 0;
  let deferredLayout: "settle" | "viewport" | null = null;

  const sameRequest = (a: FocusIdentity, b: FocusIdentity) =>
    a.trigger === b.trigger && a.token === b.token &&
    a.latitude === b.latitude && a.longitude === b.longitude &&
    Object.is(a.zoom, b.zoom);

  const current = (id: number) => active?.generation === id;

  const cancel = (reason: FocusCancellationReason, id?: number) => {
    if (!active || (id !== undefined && !current(id))) return false;
    const previous = active;
    active = null;
    previous.cleanup?.();
    if (previous.started && reason !== "user" && reason !== "unmount") {
      previous.stop?.();
    }
    if (reason === "user" || reason === "unmount") deferredLayout = null;
    notify({ request: previous.request, outcome: "cancelled", reason });
    return true;
  };

  const complete = (id: number, reached: boolean) => {
    if (!active || !current(id)) return false;
    if (!reached) return cancel("interrupted", id);
    const previous = active;
    active = null;
    previous.cleanup?.();
    notify({ request: previous.request, outcome: "completed" });
    return true;
  };

  const deferLayout = (trigger: "settle" | "viewport") => {
    if (trigger === "settle" || deferredLayout === null) deferredLayout = trigger;
  };

  const takeDeferredLayout = () => {
    const trigger = deferredLayout;
    deferredLayout = null;
    return trigger;
  };

  const accept = (request: FocusIdentity, stop: () => void) => {
    if (active && sameRequest(active.request, request)) return active.generation;
    if (active && isExplicit(active.request.trigger) && !isExplicit(request.trigger)) {
      deferLayout(request.trigger === "viewport" ? "viewport" : "settle");
      return null;
    }
    if (request.trigger === "app" && active &&
      (active.request.trigger === "selection" || active.request.trigger === "locate")) {
      notify({ request, outcome: "cancelled", reason: "superseded" });
      return null;
    }
    cancel("superseded");
    active = {
      request,
      generation: ++generation,
      retries: 0,
      started: false,
      cleanup: null,
      stop,
    };
    return generation;
  };

  const retry = (id: number, maxRetries: number) => {
    if (!active || !current(id)) return false;
    active.retries += 1;
    if (active.retries >= maxRetries) {
      cancel("timeout", id);
      return false;
    }
    return true;
  };

  const start = (id: number, move: FocusMove) => {
    if (!active || !current(id) || active.started) return false;
    active.started = true;
    move.stop();
    if (!current(id)) return false;
    let unsubscribe: (() => void) | null = null;
    let clearTimeout: (() => void) | null = null;
    active.cleanup = () => {
      unsubscribe?.();
      clearTimeout?.();
    };
    unsubscribe = move.subscribe(() => complete(id, move.reached()));
    clearTimeout = move.scheduleTimeout(() => cancel("timeout", id), move.timeoutMs);
    try {
      move.start();
      if (!move.animated) complete(id, move.reached());
    } catch {
      cancel("interrupted", id);
    }
    return true;
  };

  return {
    accept,
    cancel,
    complete,
    current,
    deferLayout,
    getActive: () => active && {
      request: active.request,
      generation: active.generation,
      started: active.started,
    },
    retry,
    setTerminalHandler: (handler: (event: FocusTerminal) => void) => { notify = handler; },
    start,
    takeDeferredLayout,
  };
}
