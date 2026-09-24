export interface CameraOwnershipStore {
  appMove: boolean;
  userOwned: boolean;
}

export type CameraRecenterTrigger =
  | "app"
  | "locate"
  | "selection"
  | "settle"
  | "viewport";

export function createCameraOwnershipStore(): CameraOwnershipStore {
  return { appMove: false, userOwned: false };
}

export function rearmCameraFollow(store: CameraOwnershipStore): void {
  store.userOwned = false;
  store.appMove = false;
}

export function markAppCameraMove(store: CameraOwnershipStore): void {
  store.appMove = true;
}

export function clearAppCameraMove(store: CameraOwnershipStore): void {
  store.appMove = false;
}

export function markUserCameraOwnership(store: CameraOwnershipStore): void {
  store.userOwned = true;
  store.appMove = false;
}

export function shouldRecenter(
  trigger: CameraRecenterTrigger,
  store: { userOwned: boolean },
): boolean {
  if (trigger === "locate" || trigger === "selection") {
    return true;
  }
  return !store.userOwned;
}
