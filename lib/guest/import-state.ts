import { readGuestEnvelope, writeGuestEnvelope } from "./store";
import { hasMeaningfulGuestData } from "./types";
import type { GuestImportState } from "./types";

export function shouldPromptImport(userId: string): boolean {
  const result = readGuestEnvelope();
  if (!hasMeaningfulGuestData(result.envelope)) return false;
  if (result.envelope.importState.lastImportedUserId === userId) return false;
  return true;
}

export function recordImportPrompt(userId: string): void {
  const result = readGuestEnvelope();
  writeGuestEnvelope({
    ...result.envelope,
    importState: {
      ...result.envelope.importState,
      lastPromptedUserId: userId,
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
    },
  });
}

export function getImportState(): GuestImportState {
  const result = readGuestEnvelope();
  return { ...result.envelope.importState };
}
