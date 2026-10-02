"use client";

import * as React from "react";

import {
  clearStaleConvertedFlag,
  resolveInstallAttempt,
  type DeviceSignals,
  type InstallAttemptResult,
} from "@/components/pwa/pwa-install-logic";

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: readonly string[];
  readonly userChoice: Promise<{
    readonly outcome: "accepted" | "dismissed";
    readonly platform: string;
  }>;
  prompt(): Promise<void>;
}

declare global {
  interface WindowEventMap {
    beforeinstallprompt: BeforeInstallPromptEvent;
  }
}

export interface PwaInstallSnapshot {
  canPrompt: boolean;
  installed: boolean;
}

export type NativeInstallOutcome = InstallAttemptResult | "unavailable";

export function collectDeviceSignals(): DeviceSignals {
  if (typeof window === "undefined") {
    return {
      userAgent: "",
      maxTouchPoints: 0,
      coarsePointer: false,
      displayModeStandalone: false,
      iosNativeStandalone: false,
    };
  }
  return {
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    coarsePointer: window.matchMedia("(pointer: coarse)").matches,
    displayModeStandalone:
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches,
    iosNativeStandalone:
      "standalone" in navigator &&
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
  };
}

const SERVER_SNAPSHOT: PwaInstallSnapshot = { canPrompt: false, installed: false };

let initialized = false;
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let appInstalledSessionFired = false;
let snapshot: PwaInstallSnapshot = SERVER_SNAPSHOT;
const listeners = new Set<() => void>();

function syncSnapshot(): void {
  snapshot = {
    canPrompt: deferredPrompt !== null,
    installed: appInstalledSessionFired,
  };
}

function emit(): void {
  syncSnapshot();
  for (const listener of listeners) {
    listener();
  }
}

export function initPwaInstallController(): void {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  clearStaleConvertedFlag(window.localStorage);
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    appInstalledSessionFired = false;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    appInstalledSessionFired = true;
    emit();
  });
  syncSnapshot();
}

export function getPwaInstallSnapshot(): PwaInstallSnapshot {
  return snapshot;
}

export function subscribePwaInstall(listener: () => void): () => void {
  initPwaInstallController();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePwaInstallState(): PwaInstallSnapshot {
  return React.useSyncExternalStore(
    subscribePwaInstall,
    getPwaInstallSnapshot,
    () => SERVER_SNAPSHOT,
  );
}

export async function requestNativeInstall(): Promise<NativeInstallOutcome> {
  initPwaInstallController();
  if (typeof window === "undefined") return "unavailable";
  const deferred = deferredPrompt;
  if (!deferred) return "unavailable";
  deferredPrompt = null;
  emit();
  const result = await resolveInstallAttempt(deferred);
  if (result === "accepted") {
    appInstalledSessionFired = true;
  }
  emit();
  return result;
}
