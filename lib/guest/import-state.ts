import { readGuestEnvelope, writeGuestEnvelope } from "./store";
import { hasMeaningfulGuestData } from "./types";
import type { GuestEnvelope, GuestImportState } from "./types";

export function guestImportDataSignature(envelope: GuestEnvelope): string {
  const source = JSON.stringify([
    envelope.customers,
    envelope.savedAddresses,
    envelope.history,
    envelope.vehicleFuelSettings,
  ]);
  let hash = 0x811c9dc5;
  for (let index = 0; index < source.length; index++) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `${source.length}:${hash.toString(16)}`;
}

function isImportable(envelope: GuestEnvelope, userId: string): boolean {
  return hasMeaningfulGuestData(envelope) && envelope.importState.lastImportedUserId !== userId;
}

export function shouldPromptImport(userId: string): boolean {
  const { envelope } = readGuestEnvelope();
  if (!isImportable(envelope, userId)) return false;
  const { lastPromptedUserId, lastDeclinedSignature } = envelope.importState;
  return !(
    lastPromptedUserId === userId &&
    lastDeclinedSignature === guestImportDataSignature(envelope)
  );
}

export function canImportGuestData(userId: string): boolean {
  try {
    return isImportable(readGuestEnvelope().envelope, userId);
  } catch {
    return false;
  }
}

export function getGuestImportedAt(userId: string): string | null {
  try {
    const { envelope } = readGuestEnvelope();
    if (!hasMeaningfulGuestData(envelope)) return null;
    const { lastImportedUserId, lastImportedAt } = envelope.importState;
    return lastImportedUserId === userId ? lastImportedAt : null;
  } catch {
    return null;
  }
}

export function recordImportPrompt(userId: string): void {
  const result = readGuestEnvelope();
  writeGuestEnvelope({
    ...result.envelope,
    importState: {
      ...result.envelope.importState,
      lastPromptedUserId: userId,
      lastDeclinedSignature: guestImportDataSignature(result.envelope),
    },
  });
}

export function recordImportComplete(userId: string): void {
  const result = readGuestEnvelope();
  writeGuestEnvelope({
    ...result.envelope,
    importState: {
      ...result.envelope.importState,
      lastPromptedUserId: userId,
      lastImportedUserId: userId,
      lastImportedAt: new Date().toISOString(),
      lastDeclinedSignature: null,
    },
  });
}

export function resetImportState(): void {
  const result = readGuestEnvelope();
  writeGuestEnvelope({
    ...result.envelope,
    importState: {
      lastPromptedUserId: null,
      lastImportedUserId: null,
      lastImportedAt: null,
      lastDeclinedSignature: null,
    },
  });
}

export function getImportState(): GuestImportState {
  const result = readGuestEnvelope();
  return { ...result.envelope.importState };
}
