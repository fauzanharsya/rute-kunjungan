import {
  clearGuestIdentityCache,
  getIdentityCacheOwner,
  invalidateIdentityCache,
  patchCachedList,
  shareCacheValue,
} from "@/lib/data/identity-cache";
import {
  GUEST_STORAGE_KEY,
  MODE_STORAGE_KEY,
  GUEST_STORAGE_VERSION,
  type GuestEnvelope,
  type GuestMode,
  createDefaultGuestEnvelope,
  deduplicateGuestHistory,
} from "./types";

export type GuestStorageErrorCode =
  | "quota-exceeded"
  | "storage-unavailable"
  | "read-failed"
  | "write-failed"
  | "clear-failed";

export class GuestStorageError extends Error {
  public readonly recoverable: boolean;
  public readonly code: GuestStorageErrorCode;

  constructor(
    message: string,
    recoverable: boolean,
    code: GuestStorageErrorCode,
  ) {
    super(message);
    this.name = "GuestStorageError";
    this.recoverable = recoverable;
    this.code = code;
  }
}

export interface GuestEnvelopeResult {
  envelope: GuestEnvelope;
  isNew: boolean;
  versionMismatch?: {
    storedVersion: number;
    latestVersion: number;
  };
}

function isLocalStorageAvailable(): boolean {
  try {
    const key = "__rutekunjungan_storage_test__";
    localStorage.setItem(key, "1");
    localStorage.removeItem(key);
    return true;
  } catch (err) {
    return (err as Record<string, unknown>)?.name === "QuotaExceededError";
  }
}

function assertLocalStorageAvailable(): void {
  if (typeof localStorage === "undefined") {
    throw new GuestStorageError(
      "LocalStorage tidak tersedia di lingkungan ini.",
      false,
      "storage-unavailable",
    );
  }
  if (!isLocalStorageAvailable()) {
    throw new GuestStorageError(
      "LocalStorage tidak dapat diakses. Periksa pengaturan privasi browser Anda.",
      false,
      "storage-unavailable",
    );
  }
}

export function readGuestEnvelope(): GuestEnvelopeResult {
  assertLocalStorageAvailable();

  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);

    if (raw === null) {
      clearGuestIdentityCache();
      return { envelope: createDefaultGuestEnvelope(), isNew: true };
    }

    const parsed = JSON.parse(raw) as GuestEnvelope;

    if (
      typeof parsed.version !== "number" ||
      parsed.version !== GUEST_STORAGE_VERSION
    ) {
      clearGuestIdentityCache();
      return {
        envelope: parsed,
        isNew: false,
        versionMismatch: {
          storedVersion: parsed.version,
          latestVersion: GUEST_STORAGE_VERSION,
        },
      };
    }

    return {
      envelope: {
        ...parsed,
        history: deduplicateGuestHistory(parsed.history),
      },
      isNew: false,
    };
  } catch (err) {
    clearGuestIdentityCache();
    if (err instanceof GuestStorageError) throw err;
    throw new GuestStorageError(
      "Gagal membaca data guest dari penyimpanan lokal.",
      true,
      "read-failed",
    );
  }
}

export function writeGuestEnvelope(envelope: GuestEnvelope): void {
  assertLocalStorageAvailable();

  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    let previous: GuestEnvelope | null = null;
    try {
      previous = raw ? JSON.parse(raw) as GuestEnvelope : null;
    } catch {
    }
    const updated: GuestEnvelope = {
      ...envelope,
      history: deduplicateGuestHistory(envelope.history),
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(updated));
    const owner = getIdentityCacheOwner("guest");
    if (!previous || shareCacheValue(previous.customers, updated.customers) !== previous.customers) invalidateIdentityCache(owner, "customers");
    if (!previous || shareCacheValue(previous.history, updated.history) !== previous.history) {
      invalidateIdentityCache(owner, "history");
      const before = new Map((previous?.history ?? []).map((entry) => [entry.routePlanId, entry]));
      const ids = new Set(updated.history.map((entry) => entry.routePlanId));
      for (const entry of updated.history) {
        const old = before.get(entry.routePlanId);
        if (!old || shareCacheValue(old, entry) !== old) invalidateIdentityCache(owner, `history:${entry.routePlanId}`);
      }
      const removedIds = new Set([...before.keys()].filter((id) => !ids.has(id)));
      if (removedIds.size > 0) {
        patchCachedList<{ routePlanId: string }>(owner, "history", (entries) => entries.filter((entry) => !removedIds.has(entry.routePlanId)));
        for (const id of removedIds) invalidateIdentityCache(owner, `history:${id}`, true);
      }
    }
  } catch (err) {
    if (err instanceof GuestStorageError) throw err;
    const errObj = err as Record<string, unknown>;
    if (errObj?.name === "QuotaExceededError") {
      throw new GuestStorageError(
        "Penyimpanan lokal penuh. Hapus beberapa data atau gunakan akun untuk menyimpan di server.",
        true,
        "quota-exceeded",
      );
    }
    throw new GuestStorageError(
      "Gagal menyimpan data guest ke penyimpanan lokal.",
      true,
      "write-failed",
    );
  }
}

export function clearGuestEnvelope(): void {
  clearGuestIdentityCache();
  assertLocalStorageAvailable();

  try {
    localStorage.removeItem(GUEST_STORAGE_KEY);
    clearGuestIdentityCache();
  } catch (err) {
    if (err instanceof GuestStorageError) throw err;
    throw new GuestStorageError(
      "Gagal menghapus data guest dari penyimpanan lokal.",
      true,
      "clear-failed",
    );
  }
}

export function readGuestMode(): GuestMode | null {
  assertLocalStorageAvailable();

  try {
    const raw = localStorage.getItem(MODE_STORAGE_KEY);
    if (raw === null) return null;
    if (raw !== "guest" && raw !== "account") return null;
    return raw as GuestMode;
  } catch (err) {
    if (err instanceof GuestStorageError) throw err;
    throw new GuestStorageError("Gagal membaca mode aplikasi.", true, "read-failed");
  }
}

export function writeGuestMode(mode: GuestMode): void {
  assertLocalStorageAvailable();

  try {
    localStorage.setItem(MODE_STORAGE_KEY, mode);
  } catch (err) {
    if (err instanceof GuestStorageError) throw err;
    const errObj = err as Record<string, unknown>;
    if (errObj?.name === "QuotaExceededError") {
      throw new GuestStorageError(
        "Penyimpanan lokal penuh. Tidak dapat menyimpan mode aplikasi.",
        true,
        "quota-exceeded",
      );
    }
    throw new GuestStorageError("Gagal menyimpan mode aplikasi.", true, "write-failed");
  }
}

export function clearGuestMode(): void {
  assertLocalStorageAvailable();

  try {
    localStorage.removeItem(MODE_STORAGE_KEY);
  } catch {
    throw new GuestStorageError("Gagal menghapus mode aplikasi.", true, "clear-failed");
  }
}
