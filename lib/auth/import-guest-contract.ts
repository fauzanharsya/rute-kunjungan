import type { GuestEnvelope } from "@/lib/guest/types";

export interface GuestImportRequest {
  expectedUserId: string;
  envelope: GuestEnvelope;
}

export interface GuestImportResult {
  guestId: string;
  fingerprint: string;
  importedCustomers: number;
  importedSavedAddresses: number;
  importedHistoryEntries: number;
  settingsOutcome: "imported" | "skipped_existing";
  customerIdMap: Record<string, string>;
  importedAt: string;
  alreadyImported: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isGuestImportResult(value: unknown): value is GuestImportResult {
  if (!isRecord(value) || !isRecord(value.customerIdMap)) return false;
  return (
    typeof value.guestId === "string" &&
    typeof value.fingerprint === "string" &&
    typeof value.importedCustomers === "number" &&
    typeof value.importedSavedAddresses === "number" &&
    typeof value.importedHistoryEntries === "number" &&
    (value.settingsOutcome === "imported" ||
      value.settingsOutcome === "skipped_existing") &&
    Object.values(value.customerIdMap).every(
      (mappedId) => typeof mappedId === "string",
    ) &&
    typeof value.importedAt === "string" &&
    typeof value.alreadyImported === "boolean"
  );
}
