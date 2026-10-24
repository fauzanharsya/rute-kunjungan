export const GUEST_IMPORT_REQUEST_EVENT = "rutekunjungan:guest-import-request";
export const GUEST_IMPORT_SETTLED_EVENT = "rutekunjungan:guest-import-settled";

export function requestGuestImport(): void {
  window.dispatchEvent(new Event(GUEST_IMPORT_REQUEST_EVENT));
}

export function notifyGuestImportSettled(): void {
  window.dispatchEvent(new Event(GUEST_IMPORT_SETTLED_EVENT));
}
