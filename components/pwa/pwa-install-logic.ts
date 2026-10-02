export const PWA_INSTALL_PROMPT_DELAY_MS = 8_000;
export const PWA_INSTALL_DISMISS_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000;
export const PWA_PROMPT_DISMISSED_UNTIL_KEY = "pwa_prompt_dismissed_until";
export const PWA_PROMPT_CONVERTED_KEY = "pwa_prompt_converted";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface DeviceSignals {
  userAgent: string;
  maxTouchPoints: number;
  coarsePointer: boolean;
  displayModeStandalone: boolean;
  iosNativeStandalone: boolean;
}

function getItemSafely(storage: StorageLike, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function setItemSafely(storage: StorageLike, key: string, value: string): boolean {
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function removeItemSafely(storage: StorageLike, key: string): boolean {
  try {
    storage.removeItem?.(key);
    return true;
  } catch {
    return false;
  }
}

export function isStandaloneApp(
  signals: Pick<DeviceSignals, "displayModeStandalone" | "iosNativeStandalone">,
): boolean {
  return signals.displayModeStandalone || signals.iosNativeStandalone;
}

export function isIosDevice(
  signals: Pick<DeviceSignals, "userAgent" | "maxTouchPoints">,
): boolean {
  const ua = signals.userAgent;
  if (/iPhone|iPod/.test(ua)) return true;
  if (/iPad/.test(ua)) return true;
  return /Macintosh/.test(ua) && signals.maxTouchPoints > 1;
}

export function isMobileDevice(
  signals: Pick<DeviceSignals, "userAgent" | "maxTouchPoints" | "coarsePointer">,
): boolean {
  if (isIosDevice(signals)) return true;
  if (/Android/.test(signals.userAgent)) return true;
  const desktopUserAgent =
    /Windows NT|Win64|X11|Linux|Macintosh|CrOS/.test(signals.userAgent);
  if (desktopUserAgent) return false;
  return signals.coarsePointer && signals.maxTouchPoints > 0;
}

export function readDismissedUntil(storage: StorageLike): number | null {
  const raw = getItemSafely(storage, PWA_PROMPT_DISMISSED_UNTIL_KEY);
  if (raw === null) return null;
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) ? value : null;
}

export function isCoolingDown(now: number, dismissedUntil: number | null): boolean {
  return dismissedUntil !== null && now < dismissedUntil;
}

export function clearStaleConvertedFlag(storage: StorageLike): void {
  removeItemSafely(storage, PWA_PROMPT_CONVERTED_KEY);
}

export function markDismissed(
  storage: StorageLike,
  now: number,
  cooldownMs: number = PWA_INSTALL_DISMISS_COOLDOWN_MS,
): number {
  const dismissedUntil = now + cooldownMs;
  setItemSafely(storage, PWA_PROMPT_DISMISSED_UNTIL_KEY, String(dismissedUntil));
  return dismissedUntil;
}

export interface EligibilityInput {
  signals: DeviceSignals;
  now: number;
  storage: StorageLike;
}

export function canOfferInstall({ signals, now, storage }: EligibilityInput): boolean {
  if (isStandaloneApp(signals)) return false;
  if (!isMobileDevice(signals)) return false;
  if (isCoolingDown(now, readDismissedUntil(storage))) return false;
  return true;
}

export interface InstallPromptLike {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: "accepted" | "dismissed" }>;
}

export type InstallAttemptResult = "accepted" | "dismissed" | "failed";

export async function resolveInstallAttempt(
  deferred: InstallPromptLike,
): Promise<InstallAttemptResult> {
  try {
    await deferred.prompt();
    const choice = await deferred.userChoice;
    return choice.outcome === "accepted" ? "accepted" : "dismissed";
  } catch {
    return "failed";
  }
}

export type InstallGuidanceChannel =
  | "ios-share"
  | "android-browser-menu"
  | "desktop-chromium-menu"
  | "generic-browser-menu";

export interface InstallGuidance {
  channel: InstallGuidanceChannel;
  steps: string[];
}

export function getManualInstallGuidance(
  signals: Pick<DeviceSignals, "userAgent" | "maxTouchPoints" | "coarsePointer">,
): InstallGuidance {
  if (isIosDevice(signals)) {
    return {
      channel: "ios-share",
      steps: [
        "Ketuk ikon Bagikan, atau buka menu \u22ef lalu ketuk Bagikan.",
        "Pilih \u201cAdd to Home Screen\u201d atau \u201cTambah ke Layar Utama\u201d; jika belum terlihat, ketuk \u201cMore\u201d di lembar Bagikan.",
        "Konfirmasi lewat \u201cTambah\u201d. Jika opsi tidak tersedia di browser ini, buka halaman ini di Safari.",
      ],
    };
  }
  if (/Android/.test(signals.userAgent)) {
    return {
      channel: "android-browser-menu",
      steps: [
        "Ketuk menu browser (ikon tiga titik) di kanan atas.",
        "Pilih \u201cInstal aplikasi\u201d atau \u201cTambahkan ke layar utama\u201d.",
        "Konfirmasi dengan mengetuk \u201cTambahkan\u201d.",
      ],
    };
  }
  if (/Chrome\/|Edg\//.test(signals.userAgent)) {
    return {
      channel: "desktop-chromium-menu",
      steps: [
        "Klik ikon instal (monitor dengan panah kecil) di ujung kanan bilah alamat.",
        "Atau buka menu browser (ikon tiga titik), lalu pilih \u201cInstal aplikasi ini\u201d.",
        "Klik \u201cInstal\u201d pada dialog browser; aplikasi terbuka di jendela terpisah.",
      ],
    };
  }
  return {
    channel: "generic-browser-menu",
    steps: [
      "Buka menu browser Anda.",
      "Cari opsi \u201cInstal aplikasi\u201d, \u201cPasang\u201d, atau \u201cTambahkan ke layar utama\u201d.",
      "Ikuti konfirmasi dari browser.",
    ],
  };
}

export function isInstallAlreadyDone(input: {
  standalone: boolean;
}): boolean {
  return input.standalone;
}
