import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it, mock } from "node:test";
import * as React from "react";
import { renderToString } from "react-dom/server";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import WelcomePage from "@/app/page";
import ProfilPage from "@/app/(main)/profil/page";
import { AuthSessionProvider, useAuthSession, type AuthSessionContextValue } from "@/components/auth/AuthSessionProvider";
import { GuestModeNotice } from "@/components/route/GuestModeNotice";
import { AlertDialogAction } from "@/components/ui/alert-dialog";
import { LoadingState } from "@/components/ui/loading-state";
import { createSupabaseBrowserClient } from "@/lib/auth/client";
import { clearGuestMode, readGuestMode, writeGuestMode } from "@/lib/guest/store";
import { GUEST_STORAGE_KEY, MODE_STORAGE_KEY } from "@/lib/guest/types";
import { clearGuestIdentityCache, setVerifiedAccountCacheOwner } from "@/lib/data/identity-cache";
import { installMountedReactHost } from "../data/mounted-react-host";

const date = "2026-10-04T00:00:00.000Z";
const fixtureUser = (id: string): User => ({ id, aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: date });
const fixtureSession = (user: User): Session => ({ user } as Session);
const fixtureProfile = (id: string) => ({ id, fullName: "Fixture", email: "", createdAt: date, updatedAt: date });
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

const values = new Map<string, string>();
const storage: Storage = {
  get length() { return values.size; },
  clear: () => values.clear(),
  getItem: (key) => values.get(key) ?? null,
  key: (index) => [...values.keys()][index] ?? null,
  removeItem: (key) => { values.delete(key); },
  setItem: (key, value) => { values.set(key, value); },
};
let host: ReturnType<typeof installMountedReactHost>;
let client: ReturnType<typeof createSupabaseBrowserClient>;
let currentUser: User | null;
let currentSession: Session | null;
let listener: ((event: AuthChangeEvent, session: Session | null) => void) | null;
let auth: AuthSessionContextValue;
let rootTree: React.ReactElement;
let profileTree: React.ReactElement;
let views: string[];
let replacements: string[];
let pushes: string[];
let writes: string[];
let reads: number;
let routes: string[];
let fetchProfile: () => Promise<Response>;
const originalFetch = globalThis.fetch;

const router = {
  back: () => { if (routes.length > 1) routes.pop(); },
  forward: () => undefined,
  refresh: () => undefined,
  hmrRefresh: () => undefined,
  prefetch: async () => undefined,
  push: (url: string) => { pushes.push(url); routes.push(url); },
  replace: (url: string) => { replacements.push(url); routes[routes.length - 1] = url; },
};

function RootProbe() {
  const tree = WelcomePage();
  const value = useAuthSession();
  const view = tree.type === LoadingState ? "loading" : "welcome";
  React.useLayoutEffect(() => { rootTree = tree; auth = value; views.push(view); });
  return React.createElement("output", null, view);
}
function ProfileProbe() {
  const tree = ProfilPage();
  const value = useAuthSession();
  React.useLayoutEffect(() => { profileTree = tree; auth = value; });
  return React.createElement("output", null, value.status);
}
function AuthProbe() {
  const value = useAuthSession();
  React.useLayoutEffect(() => { auth = value; });
  return React.createElement("output", null, value.status);
}
function findElement(node: React.ReactNode, predicate: (element: React.ReactElement<Record<string, unknown>>) => boolean): React.ReactElement<Record<string, unknown>> | null {
  for (const child of React.Children.toArray(node)) {
    if (!React.isValidElement<Record<string, unknown>>(child)) continue;
    if (predicate(child)) return child;
    const found = findElement(child.props.children as React.ReactNode, predicate);
    if (found) return found;
  }
  return null;
}
async function flush() {
  await React.act(async () => { await new Promise<void>((done) => setImmediate(done)); });
}
async function mount(probe: React.FunctionComponent = RootProbe, strict = false) {
  const tree = React.createElement(AppRouterContext.Provider, { value: router }, React.createElement(AuthSessionProvider, null, React.createElement(probe)));
  await React.act(async () => { host.root.render(strict ? React.createElement(React.StrictMode, null, tree) : tree); });
  await flush();
}
async function reload(probe: React.FunctionComponent = RootProbe) {
  await React.act(async () => { host.root.unmount(); });
  host.cleanup();
  host = installMountedReactHost();
  await mount(probe);
}
async function logoutFromProfile() {
  const action = findElement(profileTree, (element) => element.type === AlertDialogAction);
  assert.ok(action);
  const onClick = action.props.onClick as (event: { preventDefault: () => void }) => void;
  await React.act(async () => { onClick({ preventDefault: () => undefined }); });
  await flush();
}

function holdFailedRecheckPublication() {
  let modeReads = 0;
  let holdNextQueue = false;
  let publication: (() => void) | null = null;
  const originalQueue = globalThis.queueMicrotask;
  mock.method(storage, "getItem", (key: string) => {
    ++reads;
    if (key === MODE_STORAGE_KEY && ++modeReads === 3) {
      holdNextQueue = true;
      throw new Error("unavailable");
    }
    return values.get(key) ?? null;
  });
  mock.method(globalThis, "queueMicrotask", (callback: () => void) => {
    if (holdNextQueue) {
      holdNextQueue = false;
      publication = callback;
    } else {
      originalQueue(callback);
    }
  });
  return {
    release: () => {
      assert.ok(publication, "The failed recheck must queue its evidence update");
      publication();
    },
    get modeReads() { return modeReads; },
  };
}

before(async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://auth-fixture.test";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "fixture-public-key";
  client = createSupabaseBrowserClient();
  await client.auth.stopAutoRefresh();
});
beforeEach(() => {
  host = installMountedReactHost();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  values.clear();
  clearGuestIdentityCache();
  setVerifiedAccountCacheOwner(null);
  currentUser = null;
  currentSession = null;
  listener = null;
  views = [];
  replacements = [];
  pushes = [];
  writes = [];
  reads = 0;
  routes = ["/"];
  fetchProfile = async () => Response.json({ data: fixtureProfile(currentUser!.id) });
  globalThis.fetch = async (input, init) => {
    assert.equal(String(input), "/api/profile");
    assert.notEqual(init?.method, "DELETE");
    assert.notEqual(init?.method, "PATCH");
    return fetchProfile();
  };
  mock.method(storage, "getItem", (key: string) => { ++reads; return values.get(key) ?? null; });
  mock.method(storage, "setItem", (key: string, value: string) => { writes.push(key); values.set(key, value); });
  mock.method(client.auth, "getSession", async () => ({ data: { session: currentSession }, error: null }));
  mock.method(client.auth, "getUser", async () => ({ data: { user: currentUser }, error: null }));
  mock.method(client.auth, "onAuthStateChange", (callback: NonNullable<typeof listener>) => {
    listener = callback;
    let active = true;
    queueMicrotask(() => { if (active) callback("INITIAL_SESSION", currentSession); });
    return { data: { subscription: { unsubscribe: () => { active = false; listener = null; } } } };
  });
  mock.method(client.auth, "signOut", async (options: { scope: string }) => {
    assert.equal(options.scope, "local");
    currentUser = null;
    currentSession = null;
    listener?.("SIGNED_OUT", null);
    return { error: null };
  });
});
afterEach(async () => {
  await React.act(async () => { host.root.unmount(); });
  mock.restoreAll();
  globalThis.fetch = originalFetch;
  host.cleanup();
  Reflect.deleteProperty(globalThis, "localStorage");
});
after(async () => { await client.auth.stopAutoRefresh(); });

describe("actual root/provider and profile handlers mounted with mock ports", () => {
  it("SSR never reads storage and starts with the neutral placeholder", () => {
    mock.method(storage, "getItem", () => { assert.fail("SSR storage access"); });
    const html = renderToString(React.createElement(AppRouterContext.Provider, { value: router }, React.createElement(AuthSessionProvider, null, React.createElement(RootProbe))));
    assert.equal(html, "<output>loading</output>");
    assert.equal(writes.length, 0);
  });

  it("fresh anonymous entry stays Welcome without auto-writing guest", async () => {
    await mount();
    assert.equal(views[0], "loading");
    assert.equal(host.container.textContent, "welcome");
    assert.equal(readGuestMode(), null);
    assert.deepEqual(replacements, []);
    assert.equal(writes.includes(MODE_STORAGE_KEY), false);
  });

  it("raw explicit guest flag works without an envelope across reloads", async () => {
    writeGuestMode("guest");
    await mount();
    assert.deepEqual(replacements, ["/beranda"]);
    assert.equal(values.has(GUEST_STORAGE_KEY), false);
    assert.equal(views.includes("welcome"), false);
    await reload();
    assert.deepEqual(replacements, ["/beranda", "/beranda"]);
    assert.deepEqual(pushes, []);
  });

  for (const strict of [false, true]) {
    for (const latest of ["throw", null, "account", "unsupported"] as const) {
      it(`guest redirect recheck ${String(latest)} recovers to Welcome without retrying${strict ? " in StrictMode" : ""}`, async () => {
        values.set(MODE_STORAGE_KEY, "guest");
        let modeReads = 0;
        mock.method(storage, "getItem", (key: string) => {
          ++reads;
          if (key !== MODE_STORAGE_KEY) return values.get(key) ?? null;
          ++modeReads;
          if (modeReads < 3) return "guest";
          if (latest === "throw") throw new Error("unavailable");
          if (latest === null) values.delete(key);
          else values.set(key, latest);
          return values.get(key) ?? null;
        });
        await mount(RootProbe, strict);
        await flush();
        assert.equal(auth.status, "anonymous");
        assert.equal(host.container.textContent, "welcome");
        assert.deepEqual(replacements, []);
        assert.deepEqual(pushes, []);
        assert.equal(modeReads, 3);
        assert.equal(writes.includes(MODE_STORAGE_KEY), false);
        assert.equal(writes.includes(GUEST_STORAGE_KEY), false);
        const settledViews = views.length;
        await flush();
        await flush();
        assert.equal(modeReads, 3);
        assert.equal(views.length, settledViews);
        assert.equal(host.container.textContent, "welcome");
      });
    }
  }

  it("queued failed recheck evidence is ignored after an owner transition", async () => {
    values.set(MODE_STORAGE_KEY, "guest");
    const queued = holdFailedRecheckPublication();
    await mount();
    assert.equal(queued.modeReads, 3);
    assert.equal(auth.status, "anonymous");
    assert.equal(host.container.textContent, "loading");
    const response = deferred<Response>();
    fetchProfile = () => response.promise;
    await React.act(async () => {
      currentUser = fixtureUser("owner-b");
      currentSession = fixtureSession(currentUser);
      listener?.("SIGNED_IN", currentSession);
    });
    await flush();
    assert.equal(auth.status, "authenticated-initializing");
    const settledViews = views.length;
    await React.act(async () => { queued.release(); });
    await flush();
    assert.equal(views.length, settledViews);
    assert.equal(host.container.textContent, "loading");
    assert.deepEqual(replacements, []);
    await React.act(async () => { response.resolve(Response.json({ data: fixtureProfile("owner-c") })); });
    await flush();
    assert.equal(auth.status, "error");
    assert.equal(host.container.textContent, "welcome");
    assert.deepEqual(replacements, []);
    assert.equal(values.get(MODE_STORAGE_KEY), "guest");
  });

  it("queued failed recheck evidence is cancelled on unmount", async () => {
    values.set(MODE_STORAGE_KEY, "guest");
    const queued = holdFailedRecheckPublication();
    await mount();
    assert.equal(queued.modeReads, 3);
    await React.act(async () => { host.root.unmount(); });
    const settledViews = views.length;
    await React.act(async () => { queued.release(); });
    await flush();
    assert.equal(views.length, settledViews);
    assert.equal(queued.modeReads, 3);
    assert.deepEqual(replacements, []);
    assert.equal(writes.includes(MODE_STORAGE_KEY), false);
  });

  it("initial cookie/session evidence is awaited before any guest entry", async () => {
    writeGuestMode("guest");
    const sessionRead = deferred<{ data: { session: Session | null }; error: null }>();
    mock.method(client.auth, "getSession", () => sessionRead.promise);
    await mount();
    assert.equal(auth.status, "loading");
    assert.equal(views.includes("welcome"), false);
    assert.deepEqual(replacements, []);
    await React.act(async () => { sessionRead.resolve({ data: { session: null }, error: null }); });
    await flush();
    assert.deepEqual(replacements, ["/beranda"]);
  });

  it("verified account ignores unavailable guest storage and uses replace", async () => {
    currentUser = fixtureUser("owner-a");
    currentSession = fixtureSession(currentUser);
    mock.method(storage, "getItem", () => { throw new Error("unavailable"); });
    routes = ["/login", "/"];
    await mount();
    assert.equal(auth.status, "authenticated");
    assert.deepEqual(replacements, ["/beranda"]);
    assert.equal(views.includes("welcome"), false);
    assert.deepEqual(pushes, []);
    router.back();
    assert.equal(routes.at(-1), "/login");
    assert.equal(routes.includes("/"), false);
  });

  it("root mounted under an already verified account performs zero guest-mode reads", async () => {
    currentUser = fixtureUser("owner-a");
    currentSession = fixtureSession(currentUser);
    await mount(AuthProbe);
    assert.equal(auth.status, "authenticated");
    let modeReads = 0;
    mock.method(storage, "getItem", (key: string) => {
      if (key === MODE_STORAGE_KEY) ++modeReads;
      throw new Error("unavailable");
    });
    await mount();
    await flush();
    assert.equal(modeReads, 0);
    assert.equal(auth.status, "authenticated");
    assert.deepEqual(replacements, ["/beranda"]);
    assert.equal(views.includes("welcome"), false);
  });

  it("stale guest mode cannot route an account before profile initialization", async () => {
    currentUser = fixtureUser("owner-a");
    currentSession = fixtureSession(currentUser);
    writeGuestMode("guest");
    const response = deferred<Response>();
    fetchProfile = () => response.promise;
    await mount();
    assert.equal(auth.status, "authenticated-initializing");
    assert.deepEqual(replacements, []);
    assert.equal(views.includes("welcome"), false);
    await React.act(async () => { response.resolve(Response.json({ data: fixtureProfile("owner-a") })); });
    await flush();
    assert.equal(auth.status, "authenticated");
    assert.deepEqual(replacements, ["/beranda"]);
  });

  for (const failure of ["expired", "profile-missing", "profile-mismatch", "verification-error", "verification-missing"] as const) {
    it(`${failure} cannot silently fall back to stale guest`, async () => {
      currentUser = fixtureUser("owner-a");
      currentSession = fixtureSession(currentUser);
      writeGuestMode("guest");
      if (failure === "expired") fetchProfile = async () => Response.json({}, { status: 401 });
      if (failure === "profile-missing") fetchProfile = async () => Response.json({ data: null });
      if (failure === "profile-mismatch") fetchProfile = async () => Response.json({ data: fixtureProfile("owner-b") });
      if (failure === "verification-error") mock.method(client.auth, "getUser", async () => { throw new Error("verification unavailable"); });
      if (failure === "verification-missing") mock.method(client.auth, "getUser", async () => ({ data: { user: null }, error: null }));
      await mount();
      assert.ok(auth.status === "error" || auth.status === "expired");
      assert.equal(host.container.textContent, "welcome");
      assert.deepEqual(replacements, []);
    });
  }

  it("anonymous account intent is not an explicit guest choice", async () => {
    writeGuestMode("account");
    await mount();
    assert.equal(auth.status, "expired");
    assert.equal(host.container.textContent, "welcome");
    assert.deepEqual(replacements, []);
  });

  for (const mode of ["unsupported", "read-error"] as const) {
    it(`${mode} fails closed at Welcome`, async () => {
      values.set(MODE_STORAGE_KEY, mode);
      if (mode === "read-error") mock.method(storage, "getItem", () => { throw new Error("unavailable"); });
      await mount();
      assert.equal(host.container.textContent, "welcome");
      assert.deepEqual(replacements, []);
    });
  }

  it("surfaces guest transition failure in the notice instead of silently reopening", async () => {
    await mount();
    const button = findElement(rootTree, (element) => typeof element.props.onClick === "function" && React.Children.toArray(element.props.children as React.ReactNode).includes("Gunakan sebagai Tamu"));
    assert.ok(button);
    await React.act(async () => { (button.props.onClick as () => void)(); });
    const guestNoticeContent = GuestModeNotice({
      open: true,
      error: "Tidak dapat beralih ke mode tamu. Silakan coba lagi.",
      onAccept: () => undefined,
      onCancel: () => undefined,
    }) as React.ReactElement;
    const alert = findElement(guestNoticeContent, (element) => element.props.role === "alert");
    assert.ok(alert, "the notice must render an alert when a guest transition fails");
    assert.match(
      String((alert.props.children as React.ReactNode[])?.toString() ?? alert.props.children),
      /Tidak dapat beralih ke mode tamu/,
    );
    const noError = GuestModeNotice({
      open: true,
      error: null,
      onAccept: () => undefined,
      onCancel: () => undefined,
    }) as React.ReactElement;
    assert.equal(findElement(noError, (element) => element.props.role === "alert"), null);
  });

  it("Welcome guest notice acceptance persists a positive choice before home", async () => {
    await mount();
    const button = findElement(rootTree, (element) => typeof element.props.onClick === "function" && React.Children.toArray(element.props.children as React.ReactNode).includes("Gunakan sebagai Tamu"));
    assert.ok(button);
    await React.act(async () => { (button.props.onClick as () => void)(); });
    const notice = findElement(rootTree, (element) => element.type === GuestModeNotice);
    assert.ok(notice);
    assert.equal(notice.props.open, true);
    await React.act(async () => { await (notice.props.onAccept as () => Promise<void>)(); });
    assert.equal(readGuestMode(), "guest");
    assert.deepEqual(pushes, ["/beranda"]);
    await reload();
    assert.equal(host.container.textContent, "loading");
    assert.equal(replacements.at(-1), "/beranda");
  });

  it("cross-tab explicit choice and clear are observed without polling", async () => {
    await mount();
    await React.act(async () => {
      values.set(MODE_STORAGE_KEY, "guest");
      host.dispatchStorage({ key: MODE_STORAGE_KEY, oldValue: null, newValue: "guest" });
    });
    assert.deepEqual(replacements, ["/beranda"]);
    await React.act(async () => {
      values.delete(MODE_STORAGE_KEY);
      host.dispatchStorage({ key: null, oldValue: null, newValue: null });
    });
    assert.equal(host.container.textContent, "welcome");
    const idleReads = reads;
    await flush();
    await flush();
    assert.equal(reads, idleReads);
  });

  it("StrictMode bounds effects and does not double-replace", async () => {
    writeGuestMode("guest");
    await mount(RootProbe, true);
    assert.deepEqual(replacements, ["/beranda"]);
    assert.equal(views.includes("welcome"), false);
    const idleReads = reads;
    await flush();
    assert.equal(reads, idleReads);
    assert.ok(reads < 20);
  });

  for (const eventOrder of ["before-resolution", "after-resolution"] as const) {
    it(`explicit account logout (${eventOrder} SIGNED_OUT) preserves guest data and root stays Welcome`, async () => {
      currentUser = fixtureUser("owner-a");
      currentSession = fixtureSession(currentUser);
      values.set(GUEST_STORAGE_KEY, "saved-separate-guest-data");
      values.set("fixture-account-data", "unchanged");
      await mount(ProfileProbe);
      if (eventOrder === "after-resolution") mock.method(client.auth, "signOut", async () => {
        currentSession = null;
        currentUser = null;
        return { error: null };
      });
      await logoutFromProfile();
      assert.equal(auth.status, "anonymous");
      assert.equal(readGuestMode(), null);
      assert.equal(values.get(GUEST_STORAGE_KEY), "saved-separate-guest-data");
      assert.equal(values.get("fixture-account-data"), "unchanged");
      assert.deepEqual(pushes, ["/"]);
      await React.act(async () => { listener?.("SIGNED_OUT", null); });
      await mount();
      assert.equal(host.container.textContent, "welcome");
      assert.deepEqual(replacements, []);
      await reload();
      assert.equal(host.container.textContent, "welcome");
      assert.equal(readGuestMode(), null);
    });
  }

  it("guest profile exit retains the existing data reset but clears the explicit choice", async () => {
    writeGuestMode("guest");
    values.set(GUEST_STORAGE_KEY, "guest-data-to-reset");
    values.set("fixture-account-data", "unchanged");
    await mount(ProfileProbe);
    await logoutFromProfile();
    assert.equal(readGuestMode(), null);
    assert.equal(values.has(GUEST_STORAGE_KEY), false);
    assert.equal(values.get("fixture-account-data"), "unchanged");
    assert.deepEqual(pushes, ["/"]);
    await mount();
    assert.equal(host.container.textContent, "welcome");
    await reload();
    assert.equal(host.container.textContent, "welcome");
    assert.deepEqual(replacements, []);
  });

  it("account logout that fails remotely after ending the local session still exits to Welcome", async () => {
    currentUser = fixtureUser("owner-a");
    currentSession = fixtureSession(currentUser);
    values.set(GUEST_STORAGE_KEY, "saved-separate-guest-data");
    await mount(ProfileProbe);
    mock.method(client.auth, "signOut", async () => {
      currentSession = null;
      currentUser = null;
      return { error: new Error("Failed to fetch") };
    });
    await logoutFromProfile();
    assert.equal(auth.status, "anonymous");
    assert.equal(auth.error, null);
    assert.equal(readGuestMode(), null);
    assert.equal(values.get(GUEST_STORAGE_KEY), "saved-separate-guest-data");
    assert.deepEqual(pushes, ["/"]);
    await mount();
    assert.equal(host.container.textContent, "welcome");
  });

  for (const failure of ["provider", "mode-clear"] as const) {
    it(`account logout ${failure} failure is controlled and does not navigate`, async () => {
      currentUser = fixtureUser("owner-a");
      currentSession = fixtureSession(currentUser);
      values.set(GUEST_STORAGE_KEY, "saved-separate-guest-data");
      await mount(ProfileProbe);
      if (failure === "provider") mock.method(client.auth, "signOut", async () => ({ error: new Error("unavailable") }));
      if (failure === "mode-clear") mock.method(storage, "removeItem", (key: string) => {
        if (key === MODE_STORAGE_KEY) throw new Error("unavailable");
        values.delete(key);
      });
      await logoutFromProfile();
      assert.equal(auth.status, "error");
      assert.deepEqual(pushes, []);
      assert.equal(auth.error, "Gagal mengakhiri sesi. Silakan coba lagi.");
      assert.equal(values.get(GUEST_STORAGE_KEY), "saved-separate-guest-data");
      await mount();
      assert.equal(host.container.textContent, "welcome");
      assert.deepEqual(replacements, []);
    });
  }

  it("guest mode-clear failure leaves guest data intact and does not pretend to exit", async () => {
    writeGuestMode("guest");
    values.set(GUEST_STORAGE_KEY, "saved-guest-data");
    await mount(ProfileProbe);
    mock.method(storage, "removeItem", (key: string) => {
      if (key === MODE_STORAGE_KEY) throw new Error("unavailable");
      values.delete(key);
    });
    await logoutFromProfile();
    assert.deepEqual(pushes, []);
    assert.equal(values.get(GUEST_STORAGE_KEY), "saved-guest-data");
    assert.ok(findElement(profileTree, (element) => element.props.role === "alert"));
  });

  it("continueAsGuest remains a positive choice even with late SIGNED_OUT", async () => {
    currentUser = fixtureUser("owner-a");
    currentSession = fixtureSession(currentUser);
    await mount(AuthProbe);
    await React.act(async () => { await auth.continueAsGuest(); });
    await React.act(async () => { listener?.("SIGNED_OUT", null); });
    assert.equal(auth.status, "anonymous");
    assert.equal(readGuestMode(), "guest");
    await mount();
    assert.deepEqual(replacements, ["/beranda"]);
  });

  it("SIGNED_OUT cannot publish guest readiness while explicit logout is pending", async () => {
    currentUser = fixtureUser("owner-a");
    currentSession = fixtureSession(currentUser);
    await mount();
    replacements = [];
    values.set(MODE_STORAGE_KEY, "guest");
    const completion = deferred<{ error: null }>();
    mock.method(client.auth, "signOut", () => {
      currentUser = null;
      currentSession = null;
      listener?.("SIGNED_OUT", null);
      return completion.promise;
    });
    let logout!: Promise<void>;
    await React.act(async () => { logout = auth.signOutLocal(); });
    await flush();
    assert.equal(auth.status, "authenticated-initializing");
    assert.equal(host.container.textContent, "loading");
    assert.deepEqual(replacements, []);
    await React.act(async () => { completion.resolve({ error: null }); await logout; });
    await flush();
    assert.equal(host.container.textContent, "welcome");
    assert.equal(readGuestMode(), null);
    assert.deepEqual(replacements, []);
  });

  it("late SIGNED_OUT after failed mode clear cannot revive a stale guest choice", async () => {
    currentUser = fixtureUser("owner-a");
    currentSession = fixtureSession(currentUser);
    await mount();
    replacements = [];
    values.set(MODE_STORAGE_KEY, "guest");
    mock.method(client.auth, "signOut", async () => {
      currentUser = null;
      currentSession = null;
      return { error: null };
    });
    mock.method(storage, "removeItem", (key: string) => {
      if (key === MODE_STORAGE_KEY) throw new Error("unavailable");
      values.delete(key);
    });
    await React.act(async () => { await assert.rejects(auth.signOutLocal(), { message: "Gagal mengakhiri sesi. Silakan coba lagi." }); });
    await React.act(async () => { listener?.("SIGNED_OUT", null); });
    await flush();
    assert.equal(auth.status, "error");
    assert.equal(host.container.textContent, "welcome");
    assert.deepEqual(replacements, []);
  });

  it("ABA identity switches ignore stale remote user verification before root redirect", async () => {
    currentUser = fixtureUser("owner-a");
    currentSession = fixtureSession(currentUser);
    const checks = Array.from({ length: 3 }, () => deferred<{ data: { user: User }; error: null }>());
    let count = 0;
    mock.method(client.auth, "getUser", () => checks[count++]!.promise);
    await mount();
    for (const id of ["owner-b", "owner-a"]) {
      await React.act(async () => {
        currentUser = fixtureUser(id);
        currentSession = fixtureSession(currentUser);
        listener?.("SIGNED_IN", currentSession);
      });
      await flush();
    }
    assert.equal(count, 3);
    for (const [index, id] of [[0, "owner-a"], [1, "owner-b"]] as const) {
      await React.act(async () => { checks[index]!.resolve({ data: { user: fixtureUser(id) }, error: null }); });
      await flush();
      assert.deepEqual(replacements, []);
      assert.equal(auth.status, "authenticated-initializing");
      assert.equal(auth.user, null);
    }
    await React.act(async () => { checks[2]!.resolve({ data: { user: fixtureUser("owner-a") }, error: null }); });
    await flush();
    assert.equal(auth.user?.id, "owner-a");
    assert.equal(auth.profile?.id, "owner-a");
    assert.deepEqual(replacements, ["/beranda"]);
  });

  it("owner switch rejects an old profile response before routing B", async () => {
    currentUser = fixtureUser("owner-a");
    currentSession = fixtureSession(currentUser);
    const oldProfile = deferred<Response>();
    const newProfile = deferred<Response>();
    fetchProfile = () => currentUser?.id === "owner-a" ? oldProfile.promise : newProfile.promise;
    await mount();
    await React.act(async () => {
      currentUser = fixtureUser("owner-b");
      currentSession = fixtureSession(currentUser);
      listener?.("SIGNED_IN", currentSession);
    });
    await flush();
    await React.act(async () => { oldProfile.resolve(Response.json({ data: fixtureProfile("owner-a") })); });
    await flush();
    assert.equal(auth.status, "authenticated-initializing");
    assert.deepEqual(replacements, []);
    await React.act(async () => { newProfile.resolve(Response.json({ data: fixtureProfile("owner-b") })); });
    await flush();
    assert.equal(auth.user?.id, "owner-b");
    assert.equal(auth.profile?.id, "owner-b");
    assert.deepEqual(replacements, ["/beranda"]);
  });

  it("logout invalidates in-flight reconcile and late callbacks never recreate guest mode", async () => {
    currentUser = fixtureUser("owner-a");
    currentSession = fixtureSession(currentUser);
    await mount(AuthProbe);
    const pending = deferred<Response>();
    fetchProfile = () => pending.promise;
    let refresh!: Promise<void>;
    await React.act(async () => { refresh = auth.refresh(); });
    await React.act(async () => { await auth.signOutLocal(); });
    await React.act(async () => {
      pending.resolve(Response.json({ data: fixtureProfile("owner-a") }));
      await refresh;
      listener?.("SIGNED_OUT", null);
    });
    await mount();
    assert.equal(readGuestMode(), null);
    assert.equal(auth.user, null);
    assert.equal(auth.profile, null);
    assert.equal(host.container.textContent, "welcome");
    assert.deepEqual(replacements, []);
  });

  it("narrow mode clear removes no domain data", () => {
    values.set(MODE_STORAGE_KEY, "guest");
    values.set(GUEST_STORAGE_KEY, "unchanged");
    values.set("fixture-account-data", "unchanged");
    clearGuestMode();
    assert.equal(readGuestMode(), null);
    assert.equal(values.get(GUEST_STORAGE_KEY), "unchanged");
    assert.equal(values.get("fixture-account-data"), "unchanged");
  });
});
