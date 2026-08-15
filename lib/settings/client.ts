import type { VehicleFuelSettings } from "@/types/domain";

export type VehicleFuelSettingsMode = "guest" | "account";

export interface VehicleFuelSettingsAdapter {
  get: () => Promise<VehicleFuelSettings>;
  update: (settings: VehicleFuelSettings) => Promise<VehicleFuelSettings>;
}

export interface VehicleFuelSettingsAdapters {
  guest: VehicleFuelSettingsAdapter;
  account: VehicleFuelSettingsAdapter;
}

export function selectVehicleFuelSettingsAdapter(
  mode: VehicleFuelSettingsMode,
  adapters: VehicleFuelSettingsAdapters,
): VehicleFuelSettingsAdapter {
  return mode === "guest" ? adapters.guest : adapters.account;
}
