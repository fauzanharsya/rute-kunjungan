import assert from "node:assert/strict";
import test from "node:test";

import { PWA_PROMPT_CONVERTED_KEY } from "../../components/pwa/pwa-install-logic";

type Handler = (event: never) => void;

interface FakePromptEvent {
  preventDefault(): void;
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: "accepted" | "dismissed" }>;
}

function fakePromptEvent(outcome: "accepted" | "dismissed"): FakePromptEvent {
  return {
    preventDefault: () => undefined,
    prompt: async () => undefined,
    userChoice: Promise.resolve({ outcome }),
  };
}

function createFakeWindow(seed: Record<string, string> = {}) {
  const data: Record<string, string> = { ...seed };
  const handlers = new Map<string, Set<Handler>>();
  return {
    data,
    localStorage: {
      getItem: (key: string) => data[key] ?? null,
      setItem: (key: string, value: string) => {
        data[key] = value;
      },
      removeItem: (key: string) => {
        delete data[key];
      },
    },
    addEventListener: (type: string, handler: Handler) => {
      const set = handlers.get(type) ?? new Set<Handler>();
      set.add(handler);
      handlers.set(type, set);
    },
    dispatch(type: string, event: unknown) {
      for (const handler of handlers.get(type) ?? []) {
        (handler as (payload: unknown) => void)(event);
      }
    },
  };
}

const fakeWindow = createFakeWindow({ [PWA_PROMPT_CONVERTED_KEY]: "1" });

let controller: typeof import("../../components/pwa/pwa-install-controller");

const ready = (async () => {
  (globalThis as unknown as { window: unknown }).window = fakeWindow;
  controller = await import("../../components/pwa/pwa-install-controller");
})();

test("a stale converted key is migrated away and never claims installed in a tab", async () => {
  await ready;
  controller.initPwaInstallController();
  controller.initPwaInstallController();
  assert.equal(fakeWindow.data[PWA_PROMPT_CONVERTED_KEY], undefined);
  assert.equal(controller.getPwaInstallSnapshot().installed, false);
  assert.equal(controller.getPwaInstallSnapshot().canPrompt, false);
});

test("a stored beforeinstallprompt event is offered for a direct native install", async () => {
  await ready;
  fakeWindow.dispatch("beforeinstallprompt", fakePromptEvent("accepted"));
  assert.equal(controller.getPwaInstallSnapshot().canPrompt, true);
  const outcome = await controller.requestNativeInstall();
  assert.equal(outcome, "accepted");
  assert.equal(controller.getPwaInstallSnapshot().canPrompt, false);
  assert.equal(controller.getPwaInstallSnapshot().installed, true);
  assert.equal(fakeWindow.data[PWA_PROMPT_CONVERTED_KEY], undefined);
});

test("a new beforeinstallprompt after a prior install is a fresh offer, not suppression", () => {
  fakeWindow.dispatch("beforeinstallprompt", fakePromptEvent("accepted"));
  assert.equal(controller.getPwaInstallSnapshot().canPrompt, true);
  assert.equal(controller.getPwaInstallSnapshot().installed, false);
});

test("a dismissed native attempt keeps current session state as not installed", async () => {
  fakeWindow.dispatch("beforeinstallprompt", fakePromptEvent("dismissed"));
  const outcome = await controller.requestNativeInstall();
  assert.equal(outcome, "dismissed");
  assert.equal(controller.getPwaInstallSnapshot().installed, false);
  assert.equal(controller.getPwaInstallSnapshot().canPrompt, false);
});

test("appinstalled hides the current session until a fresh prompt proves otherwise", () => {
  fakeWindow.dispatch("appinstalled", undefined);
  assert.equal(controller.getPwaInstallSnapshot().installed, true);
  fakeWindow.dispatch("beforeinstallprompt", fakePromptEvent("accepted"));
  assert.equal(controller.getPwaInstallSnapshot().installed, false);
});

test("subscribers are notified whenever the snapshot changes", () => {
  const seen: boolean[] = [];
  const unsubscribe = controller.subscribePwaInstall(() => {
    seen.push(controller.getPwaInstallSnapshot().canPrompt);
  });
  fakeWindow.dispatch("beforeinstallprompt", fakePromptEvent("accepted"));
  unsubscribe();
  fakeWindow.dispatch("appinstalled", undefined);
  assert.deepEqual(seen, [true]);
});

test("requestNativeInstall reports unavailable without a stored prompt event", async () => {
  fakeWindow.dispatch("appinstalled", undefined);
  assert.equal(controller.getPwaInstallSnapshot().canPrompt, false);
  const outcome = await controller.requestNativeInstall();
  assert.equal(outcome, "unavailable");
  assert.equal(controller.getPwaInstallSnapshot().installed, true);
});

test("without a window the native request degrades to unavailable", async () => {
  await ready;
  delete (globalThis as unknown as { window?: unknown }).window;
  assert.equal(await controller.requestNativeInstall(), "unavailable");
});
