import { GUEST_STORAGE_KEY, GUEST_STORAGE_VERSION } from "@/lib/guest/types";
import { ROUTE_RESULT_SNAPSHOT_KEY } from "@/lib/routes/optimize-consumer";
import { ROUTE_RESULT_RETURN_SNAPSHOT_KEY } from "@/lib/routes/route-result-return";

export type CacheResource = "customers" | "history" | `history:${string}`;
export interface CacheOwner {
  readonly key: string;
  readonly epoch: number;
}
export interface CacheSnapshot<T> {
  readonly data: T;
  readonly dirty: boolean;
}
export interface CacheTicket {
  readonly owner: CacheOwner;
  readonly resource: CacheResource;
  readonly revision: number;
  readonly sequence: number;
}
interface Entry {
  resource: CacheResource;
  revision: number;
  invalidatedAt: number;
  sequence: number;
  snapshot: CacheSnapshot<unknown> | null;
}
interface BrowserCache {
  clock: number;
  account: CacheOwner | null;
  guest: CacheOwner | null;
  guestCreatedAt: string | null;
  guestStorageIdentity: { raw: string | null; key: string | null; createdAt: string | null; historyIds: ReadonlySet<string> } | null;
  snapshotGuestChecked: boolean;
  entries: Map<string, Entry>;
  listeners: Set<() => void>;
}

let browserCache: BrowserCache | undefined;
const maximumEntries = 128;

function state(): BrowserCache | null {
  if (typeof window === "undefined") return null;
  if (!browserCache) {
    browserCache = { clock: 0, account: null, guest: null, guestCreatedAt: null, guestStorageIdentity: null, snapshotGuestChecked: false, entries: new Map(), listeners: new Set() };
    window.addEventListener("storage", (event) => {
      if (event.key !== GUEST_STORAGE_KEY && event.key !== null) return;
      if (event.key === null || event.newValue == null) {
        clearGuestIdentityCache();
        return;
      }
      const cache = state()!;
      const previous = cache.guest;
      const current = getIdentityCacheOwner("guest");
      if (previous && current === previous) {
        invalidateIdentityCache(current, "customers");
        invalidateHistoryCache(current);
        const prefix = JSON.stringify([current.key, current.epoch]).slice(0, -1) + ",";
        for (const [key, entry] of cache.entries) {
          if (key.startsWith(prefix) && entry.resource.startsWith("history:") && !cache.guestStorageIdentity?.historyIds.has(entry.resource.slice(8))) entry.snapshot = null;
        }
        notify(cache);
      } else {
        revokeGuestRouteSnapshots();
        notify(cache);
      }
    });
  }
  return browserCache;
}

function notify(cache: BrowserCache): void {
  cache.listeners.forEach((listener) => listener());
}

function entryKey(owner: CacheOwner, resource: CacheResource): string {
  return JSON.stringify([owner.key, owner.epoch, resource]);
}

function clearOwner(cache: BrowserCache, owner: CacheOwner | null): void {
  if (owner) {
    const prefix = JSON.stringify([owner.key, owner.epoch]).slice(0, -1) + ",";
    for (const key of cache.entries.keys()) if (key.startsWith(prefix)) cache.entries.delete(key);
  }
  ++cache.clock;
}

function revokeGuestRouteSnapshots(): void {
  for (const key of [ROUTE_RESULT_SNAPSHOT_KEY, ROUTE_RESULT_RETURN_SNAPSHOT_KEY]) {
    try {
      const raw = sessionStorage.getItem(key);
      const value: unknown = raw === null ? null : JSON.parse(raw);
      if (typeof value === "object" && value !== null && "owner" in value && typeof value.owner === "object" && value.owner !== null && "mode" in value.owner && value.owner.mode === "guest") sessionStorage.removeItem(key);
    } catch {
    }
  }
}

function markGuestSnapshotChecked(cache: BrowserCache): void {
  if (cache.snapshotGuestChecked) return;
  cache.snapshotGuestChecked = true;
  queueMicrotask(() => { cache.snapshotGuestChecked = false; });
}

export function setVerifiedAccountCacheOwner(userId: string | null): void {
  const cache = state();
  if (!cache || cache.account?.key === `account:${userId}` || (!cache.account && userId === null)) return;
  clearOwner(cache, cache.account);
  if (userId) {
    clearOwner(cache, cache.guest);
    cache.guest = null;
    cache.guestCreatedAt = null;
    cache.snapshotGuestChecked = false;
    revokeGuestRouteSnapshots();
  }
  cache.account = userId ? { key: `account:${userId}`, epoch: ++cache.clock } : null;
  notify(cache);
}

export function clearGuestIdentityCache(): void {
  const cache = state();
  if (!cache) return;
  clearOwner(cache, cache.guest);
  cache.guest = null;
  cache.guestCreatedAt = null;
  cache.guestStorageIdentity = null;
  cache.snapshotGuestChecked = false;
  revokeGuestRouteSnapshots();
  notify(cache);
}

export function getIdentityCacheOwner(mode: "account" | "guest" | null, userId?: string | null): CacheOwner | null {
  const cache = state();
  if (!cache || !mode) return null;
  if (mode === "account") return cache.account?.key === `account:${userId}` ? cache.account : null;
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!cache.guestStorageIdentity || cache.guestStorageIdentity.raw !== raw) {
      const value: unknown = raw === null ? null : JSON.parse(raw);
      const valid = typeof value === "object" && value !== null && "version" in value && value.version === GUEST_STORAGE_VERSION && "guestId" in value && typeof value.guestId === "string" && value.guestId.trim() && "createdAt" in value && typeof value.createdAt === "string" && value.createdAt.trim() && "customers" in value && Array.isArray(value.customers) && "history" in value && Array.isArray(value.history);
      const historyIds = new Set<string>();
      if (valid && "history" in value && Array.isArray(value.history)) {
        for (const entry of value.history) {
          if (typeof entry === "object" && entry !== null && "routePlanId" in entry && typeof entry.routePlanId === "string") historyIds.add(entry.routePlanId);
        }
      }
      cache.guestStorageIdentity = { raw, key: valid ? `guest:${value.guestId}` : null, createdAt: valid ? value.createdAt as string : null, historyIds };
    }
  } catch {
    cache.guestStorageIdentity = null;
  }
  const key = cache.guestStorageIdentity?.key ?? null;
  const createdAt = cache.guestStorageIdentity?.createdAt ?? null;
  if ((cache.guest?.key ?? null) !== key || cache.guestCreatedAt !== createdAt) {
    const previous = cache.guest;
    clearOwner(cache, cache.guest);
    cache.guest = key ? { key, epoch: ++cache.clock } : null;
    cache.guestCreatedAt = createdAt;
    if (previous) revokeGuestRouteSnapshots();
    queueMicrotask(() => notify(cache));
  }
  markGuestSnapshotChecked(cache);
  return cache.guest;
}

export function getGuestIdentityCacheSnapshot(): CacheOwner | null {
  const cache = state();
  if (!cache) return null;
  if (!cache.snapshotGuestChecked) getIdentityCacheOwner("guest");
  return cache.guest;
}

function isSnapshotOwnerCurrent(owner: CacheOwner | null): owner is CacheOwner {
  const cache = state();
  if (!cache || !owner) return false;
  return owner.key.startsWith("account:") ? cache.account === owner : getGuestIdentityCacheSnapshot() === owner;
}

export function isCacheOwnerCurrent(owner: CacheOwner | null): owner is CacheOwner {
  if (!owner) return false;
  const current = owner.key.startsWith("account:")
    ? getIdentityCacheOwner("account", owner.key.slice(8))
    : getIdentityCacheOwner("guest");
  return current === owner;
}

export function subscribeIdentityCache(listener: () => void): () => void {
  const cache = state();
  if (!cache) return () => undefined;
  cache.listeners.add(listener);
  return () => cache.listeners.delete(listener);
}

export function getServerCacheSnapshot(): null {
  return null;
}

export function getServerCacheInvalidationRevision(): number {
  return 0;
}

export function readIdentityCache<T>(owner: CacheOwner | null, resource: CacheResource): CacheSnapshot<T> | null {
  const cache = state();
  if (!cache || !isSnapshotOwnerCurrent(owner)) return null;
  return (cache.entries.get(entryKey(owner, resource))?.snapshot as CacheSnapshot<T> | null) ?? null;
}

export function getCacheInvalidationRevision(owner: CacheOwner | null, resource: CacheResource): number {
  const cache = state();
  if (!cache || !isSnapshotOwnerCurrent(owner)) return 0;
  return cache.entries.get(entryKey(owner, resource))?.invalidatedAt ?? 0;
}

function entry(cache: BrowserCache, owner: CacheOwner, resource: CacheResource): Entry {
  const key = entryKey(owner, resource);
  let result = cache.entries.get(key);
  if (!result) {
    if (cache.entries.size >= maximumEntries) {
      const oldestDetail = [...cache.entries.keys()].find((existing) => existing.includes('"history:'));
      if (oldestDetail) cache.entries.delete(oldestDetail);
    }
    result = { resource, revision: ++cache.clock, invalidatedAt: 0, sequence: 0, snapshot: null };
    cache.entries.set(key, result);
  }
  return result;
}

export function beginCacheRead(owner: CacheOwner | null, resource: CacheResource): CacheTicket | null {
  const cache = state();
  if (!cache || !isCacheOwnerCurrent(owner)) return null;
  const current = entry(cache, owner, resource);
  current.sequence = ++cache.clock;
  return { owner, resource, revision: current.revision, sequence: current.sequence };
}

export function isCacheTicketCurrent(ticket: CacheTicket | null): ticket is CacheTicket {
  const cache = state();
  if (!cache || !ticket || !isCacheOwnerCurrent(ticket.owner)) return false;
  const current = cache.entries.get(entryKey(ticket.owner, ticket.resource));
  return current?.revision === ticket.revision && current.sequence === ticket.sequence;
}

export function shareCacheValue<T>(previous: T, next: T): T {
  if (Object.is(previous, next)) return previous;
  if (!previous || !next || typeof previous !== "object" || typeof next !== "object" || Array.isArray(previous) !== Array.isArray(next)) return next;
  const before = previous as Record<string, unknown>;
  const after = next as Record<string, unknown>;
  const keys = Object.keys(after);
  let equal = Object.keys(before).length === keys.length;
  const shared: Record<string, unknown> = Array.isArray(next) ? [] as unknown as Record<string, unknown> : {};
  for (const key of keys) {
    shared[key] = shareCacheValue(before[key], after[key]);
    if (!Object.hasOwn(before, key) || shared[key] !== before[key]) equal = false;
  }
  return equal ? previous : shared as T;
}

export function commitCacheRead<T>(ticket: CacheTicket | null, data: T): T {
  const cache = state();
  if (!cache || !isCacheTicketCurrent(ticket)) return data;
  const current = cache.entries.get(entryKey(ticket.owner, ticket.resource))!;
  const shared = current.snapshot ? shareCacheValue(current.snapshot.data as T, data) : data;
  if (!current.snapshot || current.snapshot.data !== shared || current.snapshot.dirty) {
    current.snapshot = { data: shared, dirty: false };
    notify(cache);
  }
  return shared;
}

export function invalidateIdentityCache(owner: CacheOwner | null, resource: CacheResource, evict = false): void {
  const cache = state();
  if (!cache || !isCacheOwnerCurrent(owner)) return;
  const current = entry(cache, owner, resource);
  current.revision = ++cache.clock;
  current.invalidatedAt = current.revision;
  if (evict) current.snapshot = null;
  else if (current.snapshot) current.snapshot = { data: current.snapshot.data, dirty: true };
  notify(cache);
}

export function invalidateHistoryCache(owner: CacheOwner | null): void {
  const cache = state();
  if (!cache || !isCacheOwnerCurrent(owner)) return;
  invalidateIdentityCache(owner, "history");
  const prefix = JSON.stringify([owner.key, owner.epoch]).slice(0, -1) + ",";
  for (const [key, current] of cache.entries) {
    if (key.startsWith(prefix) && key.includes('"history:')) {
      current.revision = ++cache.clock;
      current.invalidatedAt = current.revision;
      if (current.snapshot) current.snapshot = { data: current.snapshot.data, dirty: true };
    }
  }
  notify(cache);
}

export function patchCachedList<T>(owner: CacheOwner | null, resource: "customers" | "history", patch: (data: T[]) => T[]): void {
  const previous = readIdentityCache<T[]>(owner, resource);
  invalidateIdentityCache(owner, resource);
  const cache = state();
  if (!previous || !cache || !isCacheOwnerCurrent(owner)) return;
  entry(cache, owner, resource).snapshot = { data: shareCacheValue(previous.data, patch(previous.data)), dirty: true };
  notify(cache);
}

export function isCacheAuthorizationError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "status" in error && (error.status === 401 || error.status === 403);
}

export function getCacheMutationOwner(owner: CacheOwner | null): CacheOwner | null {
  const key = owner?.key;
  if (isCacheOwnerCurrent(owner)) return owner;
  return key?.startsWith("account:") ? getIdentityCacheOwner("account", key.slice(8)) : null;
}

export async function acknowledgeCacheMutation<T>(owner: CacheOwner | null, work: () => Promise<T>, acknowledge: (result: T) => void, uncertain: (currentOwner: CacheOwner) => void): Promise<T> {
  try {
    const result = await work();
    if (isCacheOwnerCurrent(owner)) acknowledge(result);
    else {
      const currentOwner = getCacheMutationOwner(owner);
      if (currentOwner) uncertain(currentOwner);
    }
    return result;
  } catch (error) {
    const currentOwner = getCacheMutationOwner(owner);
    if (currentOwner) {
      uncertain(currentOwner);
      if (currentOwner === owner && isCacheAuthorizationError(error) && currentOwner.key.startsWith("account:")) setVerifiedAccountCacheOwner(null);
    }
    throw error;
  }
}
