const DEFAULT_RETURN_TARGET = "/profil/alamat";

const ALLOWED_RETURN_TARGETS = new Set([
  DEFAULT_RETURN_TARGET,
  "/rute/titik-awal",
  "/rute/titik-akhir",
]);

export type SavedAddressReturnTarget =
  | "/profil/alamat"
  | "/rute/titik-awal"
  | "/rute/titik-akhir";

export function resolveSavedAddressReturnTarget(
  returnTo: string | null | undefined,
): SavedAddressReturnTarget {
  if (returnTo && ALLOWED_RETURN_TARGETS.has(returnTo)) {
    return returnTo as SavedAddressReturnTarget;
  }

  return DEFAULT_RETURN_TARGET;
}
