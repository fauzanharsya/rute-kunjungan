import type { SavedAddress } from "@/types/domain";

export function getVisibleAddressIds(addresses: readonly SavedAddress[]): string[] {
  return addresses.map((address) => address.id);
}

export function toggleSelectedAddressId(
  current: ReadonlySet<string>,
  addressId: string,
): Set<string> {
  const next = new Set(current);
  if (next.has(addressId)) next.delete(addressId);
  else next.add(addressId);
  return next;
}

export function applyVisibleSelectAll(
  current: ReadonlySet<string>,
  visibleIds: readonly string[],
): Set<string> {
  const next = new Set(current);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => next.has(id));
  for (const id of visibleIds) {
    if (allVisibleSelected) next.delete(id);
    else next.add(id);
  }
  return next;
}

export interface SavedAddressesDeleteOutcome {
  remainingSelectedIds: Set<string>;
  allSucceeded: boolean;
}

export function resolveBulkDeleteOutcome(
  selectedIds: ReadonlySet<string>,
  failedIds: ReadonlySet<string>,
): SavedAddressesDeleteOutcome {
  if (failedIds.size === 0) {
    return { remainingSelectedIds: new Set(), allSucceeded: true };
  }
  const remaining = new Set<string>();
  for (const id of failedIds) {
    if (selectedIds.has(id)) remaining.add(id);
  }
  return { remainingSelectedIds: remaining, allSucceeded: false };
}
