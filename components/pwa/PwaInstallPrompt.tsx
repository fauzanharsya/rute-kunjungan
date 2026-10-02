"use client";

import * as React from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Share, Smartphone, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  PWA_INSTALL_PROMPT_DELAY_MS,
  canOfferInstall,
  getManualInstallGuidance,
  isIosDevice,
  isStandaloneApp,
  markDismissed,
  type InstallGuidance,
} from "@/components/pwa/pwa-install-logic";
import {
  collectDeviceSignals,
  requestNativeInstall,
  usePwaInstallState,
  type NativeInstallOutcome,
} from "@/components/pwa/pwa-install-controller";

const BOTTOM_NAV_SELECTOR = 'nav[aria-label="Navigasi utama"]';
const DEFAULT_ICON_SRC = "/icons/icon-192.png";

export const PWA_INSTALL_BANNER_EXIT_MS = 200;

export type BannerDismissMode = "immediate" | "animated";

export function resolveBannerDismissMode(
  reducedMotion: boolean,
): BannerDismissMode {
  return reducedMotion ? "immediate" : "animated";
}

export type InstallAttemptFeedback = "accepted" | "refused" | "recovery";

export function resolveInstallAttemptFeedback(
  outcome: NativeInstallOutcome,
): InstallAttemptFeedback {
  switch (outcome) {
    case "accepted":
      return "accepted";
    case "dismissed":
      return "refused";
    default:
      return "recovery";
  }
}

export interface PwaInstallPromptProps {
  iconSrc?: string;
  delayMs?: number;
}

type InstallStatus = "idle" | "installing";

export function PwaInstallPrompt({
  iconSrc = DEFAULT_ICON_SRC,
  delayMs = PWA_INSTALL_PROMPT_DELAY_MS,
}: PwaInstallPromptProps) {
  const pathname = usePathname();
  const installState = usePwaInstallState();
  const [visible, setVisible] = React.useState(false);
  const [timerDone, setTimerDone] = React.useState(false);
  const [isIos, setIsIos] = React.useState(false);
  const [installStatus, setInstallStatus] = React.useState<InstallStatus>("idle");
  const [bottomOffset, setBottomOffset] = React.useState(0);
  const [iconFailed, setIconFailed] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const [reducedMotion, setReducedMotion] = React.useState(false);
  const [recovery, setRecovery] = React.useState<InstallGuidance | null>(null);

  const eligibleRef = React.useRef(false);
  const iosGuideRef = React.useRef(false);
  const exitTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    const signals = collectDeviceSignals();
    if (!canOfferInstall({ signals, now: Date.now(), storage: window.localStorage })) {
      return;
    }
    eligibleRef.current = true;
    iosGuideRef.current = isStandaloneApp(signals) ? false : isIosDevice(signals);

    const timer = window.setTimeout(() => {
      setTimerDone(true);
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [delayMs]);

  React.useEffect(() => {
    const reveal = () => {
      if (!eligibleRef.current || !timerDone || visible) return;
      if (installState.installed) return;
      if (!installState.canPrompt && !iosGuideRef.current) return;
      setIsIos(iosGuideRef.current);
      setVisible(true);
    };
    reveal();
  }, [timerDone, installState.canPrompt, installState.installed, visible]);

  React.useEffect(() => {
    if (!visible) return;
    let frame = 0;
    const measure = () => {
      const nav = document.querySelector(BOTTOM_NAV_SELECTOR);
      setBottomOffset(nav ? Math.ceil(nav.getBoundingClientRect().height) : 0);
    };
    measure();
    frame = window.requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
    };
  }, [visible, pathname]);

  React.useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => {
      media.removeEventListener("change", sync);
    };
  }, []);

  React.useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    };
  }, []);

  const dismiss = React.useCallback(() => {
    eligibleRef.current = false;
    markDismissed(window.localStorage, Date.now());
    if (resolveBannerDismissMode(reducedMotion) === "immediate") {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      setLeaving(false);
      setVisible(false);
      return;
    }
    if (exitTimerRef.current !== null) return;
    setLeaving(true);
    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
      setLeaving(false);
      setVisible(false);
    }, PWA_INSTALL_BANNER_EXIT_MS);
  }, [reducedMotion]);

  const showRecovery = recovery !== null && !installState.canPrompt;

  const install = React.useCallback(async () => {
    if (installStatus === "installing" || showRecovery) return;
    setInstallStatus("installing");
    const result = await requestNativeInstall();
    setInstallStatus("idle");
    const feedback = resolveInstallAttemptFeedback(result);
    if (feedback === "accepted") return;
    if (feedback === "refused") {
      dismiss();
      return;
    }
    setRecovery(getManualInstallGuidance(collectDeviceSignals()));
  }, [dismiss, installStatus, showRecovery]);

  if (!visible || installState.installed) return null;

  return (
    <>
      <style>{`@keyframes rk-pwa-slide-up{from{transform:translateY(100%);opacity:0}to{transform:translateY(0);opacity:1}}@keyframes rk-pwa-slide-down-fade{from{transform:translateY(0);opacity:1}to{transform:translateY(100%);opacity:0}}`}</style>
      <div
        role="region"
        aria-label="Pasang aplikasi Rute Kunjungan"
        className="pointer-events-none fixed inset-x-0 z-50"
        style={{ bottom: bottomOffset }}
      >
        <div
          data-pwa-install-banner={leaving ? "leaving" : "visible"}
          className={cn(
            "pointer-events-auto mx-auto w-full max-w-md px-4 pb-4",
            !reducedMotion &&
              (leaving
                ? "animate-[rk-pwa-slide-down-fade_200ms_ease-in_forwards]"
                : "animate-[rk-pwa-slide-up_0.35s_ease-out]"),
          )}
          style={{
            paddingBottom:
              bottomOffset === 0
                ? "calc(1rem + env(safe-area-inset-bottom))"
                : undefined,
          }}
        >
          <div className="flex flex-col gap-3 rounded-[16px] border border-border bg-card p-4 shadow-[0px_12px_24px_-12px_rgba(0,0,0,0.18)]">
            <div className="flex items-start gap-3">
              <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-primary">
                {iconFailed ? (
                  <Smartphone className="size-6" aria-hidden />
                ) : (
                  <Image
                    src={iconSrc}
                    alt=""
                    width={48}
                    height={48}
                    unoptimized
                    className="size-12 rounded-full object-contain"
                    onError={() => setIconFailed(true)}
                  />
                )}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="text-sm font-semibold leading-5 text-card-foreground">
                  Pasang Rute Kunjungan
                </p>
                <p className="text-xs leading-4 text-muted-foreground">
                  {isIos
                    ? "Ketuk Bagikan (atau \u22ef \u2192 Bagikan), lalu pilih \u201cTambah ke Layar Utama\u201d. Jika belum terlihat, pilih \u201cMore\u201d."
                    : "Akses rute kunjungan lebih cepat langsung dari layar utama."}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Tutup saran pemasangan"
                className="-mr-1 -mt-1 size-8 shrink-0 text-muted-foreground"
                onClick={dismiss}
              >
                <X className="size-4" aria-hidden />
              </Button>
            </div>
            {isIos ? (
              <div className="flex items-center gap-2 rounded-lg bg-secondary px-3 py-2.5 text-xs font-medium leading-4 text-secondary-foreground">
                <Share className="size-4 shrink-0" aria-hidden />
                <span>Bagikan &rarr; Tambah ke Layar Utama</span>
              </div>
            ) : showRecovery && recovery ? (
              <div className="flex flex-col gap-2.5" role="status">
                <p className="text-xs font-medium leading-4 text-destructive">
                  Pemasangan otomatis belum tersedia. Anda dapat memasang lewat
                  menu browser:
                </p>
                <ol className="flex flex-col gap-1.5 rounded-lg bg-secondary px-3 py-2.5">
                  {recovery.steps.map((step, index) => (
                    <li
                      key={step}
                      className="flex items-start gap-2 text-xs leading-4 text-secondary-foreground"
                    >
                      <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                        {index + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
                <Button
                  variant="outline"
                  className="h-10 w-full rounded-full"
                  onClick={dismiss}
                >
                  Tutup
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  className={cn("h-11 flex-1 rounded-full")}
                  onClick={dismiss}
                >
                  Nanti Saja
                </Button>
                <Button
                  className="h-11 flex-1 rounded-full shadow-[0px_4px_6px_rgba(0,106,53,0.2)]"
                  disabled={installStatus === "installing"}
                  onClick={() => {
                    void install();
                  }}
                >
                  {installStatus === "installing" ? "Memasang..." : "Instal Sekarang"}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
