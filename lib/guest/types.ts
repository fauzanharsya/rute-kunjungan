import type {
  Customer,
  RoutePlanDraft,
  SavedAddress,
  VehicleFuelSettings,
  OptimizedRouteResult,
} from "@/types/domain";

export const GUEST_STORAGE_KEY = "rutekunjungan.guest.v1";
export const MODE_STORAGE_KEY = "rutekunjungan.mode.v1";
export const GUEST_STORAGE_VERSION = 1;

export type GuestMode = "guest" | "account";

export interface GuestImportState {
  lastPromptedUserId: string | null;
  lastImportedUserId: string | null;
  lastImportedAt: string | null;
  lastDeclinedSignature?: string | null;
}

export interface GuestEnvelope {
  version: number;
  guestId: string;
  createdAt: string;
  updatedAt: string;
  acknowledgedGuestNoticeAt: string | null;
  importState: GuestImportState;
  customers: Customer[];
  savedAddresses: SavedAddress[];
  vehicleFuelSettings: VehicleFuelSettings;
  activeRouteDraft: RoutePlanDraft | null;
  history: OptimizedRouteResult[];
}

export function deduplicateGuestHistory(
  history: OptimizedRouteResult[],
): OptimizedRouteResult[] {
  const routePlanIds = new Set<string>();

  return history.filter((entry) => {
    if (routePlanIds.has(entry.routePlanId)) return false;
    routePlanIds.add(entry.routePlanId);
    return true;
  });
}

export function upsertGuestHistoryEntry(
  history: OptimizedRouteResult[],
  entry: OptimizedRouteResult,
): OptimizedRouteResult[] {
  return [
    entry,
    ...history.filter((item) => item.routePlanId !== entry.routePlanId),
  ];
}

export const defaultGuestVehicleFuelSettings: VehicleFuelSettings = {
  fuelConsumptionKmPerLiter: 45,
  fuelPricePerLiter: 10000,
  fuelType: "Pertalite",
};

export function createGuestId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 10);
  return `guest_${timestamp}${random}`;
}

export function createDefaultGuestEnvelope(now = new Date()): GuestEnvelope {
  const iso = now.toISOString();
  return {
    version: GUEST_STORAGE_VERSION,
    guestId: createGuestId(),
    createdAt: iso,
    updatedAt: iso,
    acknowledgedGuestNoticeAt: null,
    importState: {
      lastPromptedUserId: null,
      lastImportedUserId: null,
      lastImportedAt: null,
    },
    customers: [],
    savedAddresses: [],
    vehicleFuelSettings: {
      ...defaultGuestVehicleFuelSettings,
      updatedAt: iso,
    },
    activeRouteDraft: null,
    history: [],
  };
}

export function hasMeaningfulGuestData(envelope: GuestEnvelope): boolean {
  if (envelope.customers.length > 0) return true;
  if (envelope.savedAddresses.length > 0) return true;
  if (envelope.history.length > 0) return true;
  if (envelope.activeRouteDraft !== null) return true;

  const settings = envelope.vehicleFuelSettings;
  if (
    settings.fuelConsumptionKmPerLiter !==
      defaultGuestVehicleFuelSettings.fuelConsumptionKmPerLiter ||
    settings.fuelPricePerLiter !==
      defaultGuestVehicleFuelSettings.fuelPricePerLiter ||
    settings.fuelType !== defaultGuestVehicleFuelSettings.fuelType
  ) {
    return true;
  }

  return false;
}
