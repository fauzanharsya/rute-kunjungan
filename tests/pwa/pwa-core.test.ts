import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import manifest from "../../app/manifest";

const root = process.cwd();

test("manifest points to valid PNG assets with expected dimensions", () => {
  const data = manifest();
  assert.equal(data.start_url, "/");
  assert.equal(data.scope, "/");
  assert.equal(data.display, "standalone");
  assert.equal(data.theme_color, "#f6f8f7");
  assert.equal(data.background_color, "#f6f8f7");
  assert.equal(data.icons?.length, 3);

  for (const icon of [...(data.icons ?? []), { src: "/icons/apple-touch-icon.png", sizes: "180x180" }]) {
    const png = readFileSync(join(root, "public", icon.src.slice(1)));
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    const dimension = Number(icon.sizes?.split("x")[0]);
    assert.equal(png.readUInt32BE(16), dimension);
    assert.equal(png.readUInt32BE(20), dimension);
  }
});

test("service worker only handles eligible navigations and never caches their responses", async () => {
  const listeners = new Map<string, (event: Record<string, unknown>) => void>();
  const operations: string[] = [];
  const fallback = new Response("offline");
  const browserCachedPage = new Response("cached HTML spinner", { headers: { "x-nextjs-cache": "HIT" } });
  let online = false;
  const cache = {
    add: async (path: string) => { operations.push(`add:${path}`); },
    match: async (path: string) => { operations.push(`match:${path}`); return fallback; },
  };
  const cachesMock = {
    open: async (key: string) => { operations.push(`open:${key}`); return cache; },
    keys: async () => ["rutekunjungan-offline-v1", "unrelated-cache"],
    delete: async (key: string) => { operations.push(`delete:${key}`); return true; },
  };
  runInNewContext(readFileSync(join(root, "public/sw.js"), "utf8"), {
    self: {
      location: { origin: "https://example.test" },
      addEventListener: (name: string, handler: (event: Record<string, unknown>) => void) => { listeners.set(name, handler); },
    },
    caches: cachesMock,
    URL,
    Response,
    fetch: async (request: { url: string }, init?: RequestInit) => {
      operations.push(`fetch:${request.url}:${init?.cache ?? "default"}`);
      if (init?.cache !== "no-store") return browserCachedPage;
      if (!online) throw new Error("network down");
      return new Response("online");
    },
  });

  const runLifecycle = async (name: string) => {
    let result: Promise<unknown> | undefined;
    listeners.get(name)?.({ waitUntil: (promise: Promise<unknown>) => { result = promise; } });
    await result;
  };
  await runLifecycle("install");
  await runLifecycle("activate");
  assert.ok(operations.includes("add:/offline.html"));
  assert.ok(operations.includes("delete:rutekunjungan-offline-v1"));
  assert.ok(!operations.includes("delete:unrelated-cache"));

  const dispatch = async (url: string, options: { method?: string; mode?: string; headers?: Headers } = {}) => {
    let result: Promise<Response> | undefined;
    listeners.get("fetch")?.({
      request: { url, method: options.method ?? "GET", mode: options.mode ?? "navigate", headers: options.headers ?? new Headers() },
      respondWith: (response: Promise<Response>) => { result = response; },
    });
    return result;
  };

  assert.equal(await dispatch("https://example.test/api/customers"), undefined);
  assert.equal(await dispatch("https://example.test/_next/static/chunk.js"), undefined);
  assert.equal(await dispatch("https://elsewhere.test/private"), undefined);
  assert.equal(await dispatch("https://example.test/rute", { method: "POST" }), undefined);
  assert.equal(await dispatch("https://example.test/rute", { mode: "cors" }), undefined);
  assert.equal(await dispatch("https://example.test/rute", { headers: new Headers({ RSC: "1" }) }), undefined);
  assert.equal(await dispatch("https://example.test/rute", { headers: new Headers({ "Next-Router-State-Tree": "[]" }) }), undefined);
  assert.equal(await (await dispatch("https://example.test/rute"))?.text(), "offline");
  assert.ok(operations.includes("fetch:https://example.test/rute:no-store"));
  assert.ok(operations.includes("match:/offline.html"));
  online = true;
  assert.equal(await (await dispatch("https://example.test/rute"))?.text(), "online");
  assert.ok(!operations.some((item) => item.includes(":default")));
  assert.ok(!operations.some((item) => item.startsWith("put:")));
});

test("status bar tints align with each surface's own canvas", () => {
  const layout = readFileSync(join(root, "app/layout.tsx"), "utf8");
  assert.match(layout, /themeColor: "#f6f8f7"/);
  const offline = readFileSync(join(root, "public/offline.html"), "utf8");
  assert.match(offline, /<meta name="theme-color" content="#f3f8f4" \/>/);
  assert.match(offline, /background: #f3f8f4/);
});

test("app icon, favicon, apple touch icon and public logo reuse the manifest artwork", () => {
  const reference = readFileSync(join(root, "public/icons/icon-512.png"));
  assert.equal(reference.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");

  for (const file of ["app/icon.png", "public/logo.png"]) {
    const icon = readFileSync(join(root, file));
    assert.deepEqual(icon, reference, `${file} must match the 512px manifest icon`);
  }

  const favicon = readFileSync(join(root, "app/favicon.ico"));
  assert.deepEqual(
    favicon,
    readFileSync(join(root, "public/icons/icon-192.png")),
    "favicon must reuse the 192px app icon",
  );

  const apple = readFileSync(join(root, "app/apple-icon.png"));
  const appleReference = readFileSync(join(root, "public/icons/apple-touch-icon.png"));
  assert.deepEqual(apple, appleReference);
  assert.equal(apple.readUInt32BE(16), 180);
  assert.equal(apple.readUInt32BE(20), 180);
});

test("layout does not override metadata icons so the app icon link is emitted", () => {
  const layout = readFileSync(join(root, "app/layout.tsx"), "utf8");
  assert.doesNotMatch(layout, /icons:\s*\{/);
});

test("active UI presents the display name as Rute Kunjungan", () => {
  const data = manifest();
  assert.equal(data.name, "Rute Kunjungan");
  assert.equal(data.short_name, "Rute Kunjungan");
  const displayFiles = [
    "app/page.tsx",
    "app/layout.tsx",
    "app/manifest.ts",
    "public/offline.html",
    "components/forms/AuthFormShell.tsx",
    "components/pwa/PwaInstallPrompt.tsx",
    "components/pwa/AccountInstallAction.tsx",
  ];
  for (const file of displayFiles) {
    const content = readFileSync(join(root, file), "utf8");
    assert.equal(content.includes("RuteKunjungan"), false, file);
    assert.ok(content.includes("Rute Kunjungan"), file);
  }
});
