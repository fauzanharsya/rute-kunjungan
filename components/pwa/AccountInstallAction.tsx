"use client";

import * as React from "react";
import {
  CheckCircle2,
  ChevronRight,
  Download,
  Loader2,
  Smartphone,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getManualInstallGuidance,
  isStandaloneApp,
  type DeviceSignals,
  type InstallGuidance,
} from "@/components/pwa/pwa-install-logic";
import {
  collectDeviceSignals,
  requestNativeInstall,
  usePwaInstallState,
  type NativeInstallOutcome,
} from "@/components/pwa/pwa-install-controller";

export type InstallTapAction = "native-prompt" | "manual-guidance" | "ignore";

export type AccountRowView = "install-action" | "installed-status";

export function resolveAccountRowView(input: {
  runningStandalone: boolean;
  sessionInstalled: boolean;
}): AccountRowView {
  if (input.runningStandalone) return "installed-status";
  return "install-action";
}

export function resolveInstallTapAction(input: {
  installing: boolean;
  canPrompt: boolean;
}): InstallTapAction {
  if (input.installing) return "ignore";
  return input.canPrompt ? "native-prompt" : "manual-guidance";
}

export function needsManualGuidanceAfterAttempt(
  outcome: NativeInstallOutcome,
): boolean {
  return outcome !== "accepted";
}

const NEUTRAL_SIGNALS: DeviceSignals = {
  userAgent: "",
  maxTouchPoints: 0,
  coarsePointer: false,
  displayModeStandalone: false,
  iosNativeStandalone: false,
};

type RequestStatus = "idle" | "installing";

export function AccountInstallAction() {
  const installState = usePwaInstallState();
  const [signals, setSignals] = React.useState<DeviceSignals | null>(null);
  const [manualOpen, setManualOpen] = React.useState(false);
  const [status, setStatus] = React.useState<RequestStatus>("idle");

  React.useEffect(() => {
    const load = () => setSignals(collectDeviceSignals());
    load();
  }, []);

  const runningStandalone = signals ? isStandaloneApp(signals) : false;
  const view = resolveAccountRowView({
    runningStandalone,
    sessionInstalled: installState.installed,
  });

  const guidance: InstallGuidance = getManualInstallGuidance(
    signals ?? NEUTRAL_SIGNALS,
  );

  const installing = status === "installing";

  const runNativeInstall = async () => {
    setStatus("installing");
    const outcome = await requestNativeInstall();
    setStatus("idle");
    if (needsManualGuidanceAfterAttempt(outcome)) {
      setManualOpen(true);
    }
  };

  const handleTap = () => {
    const action = resolveInstallTapAction({
      installing,
      canPrompt: installState.canPrompt,
    });
    if (action === "ignore") return;
    if (action === "manual-guidance") {
      setManualOpen(true);
      return;
    }
    void runNativeInstall();
  };

  if (view === "installed-status") {
    return (
      <div
        className="flex min-h-14 items-center gap-3 px-4 py-3"
        data-pwa-install-status="installed"
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <CheckCircle2 className="h-4 w-4" aria-hidden />
        </div>
        <span className="flex-1 text-base text-foreground">
          Sedang berjalan sebagai aplikasi
        </span>
        <span className="text-sm text-muted-foreground">
          Buka lewat ikon aplikasi
        </span>
      </div>
    );
  }

  return (
    <Dialog open={manualOpen} onOpenChange={setManualOpen}>
      <button
        type="button"
        onClick={handleTap}
        disabled={installing}
        aria-busy={installing}
        className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70"
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Download className="h-4 w-4" aria-hidden />
        </div>
        <span className="flex-1 text-base">
          {installing ? "Memasang..." : "Pasang Aplikasi"}
        </span>
        {installing ? (
          <Loader2
            className="h-4 w-4 animate-spin text-muted-foreground"
            aria-hidden
          />
        ) : (
          <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
        )}
      </button>
      <DialogContent className="max-w-[calc(100%-2rem)] rounded-[16px] sm:max-w-md">
        <DialogHeader className="gap-1">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
              <Smartphone className="size-5" aria-hidden />
            </span>
            Pasang Rute Kunjungan
          </DialogTitle>
          <DialogDescription className="text-sm leading-5">
            Simpan aplikasi di layar utama agar Rute Kunjungan lebih cepat
            diakses.
          </DialogDescription>
        </DialogHeader>
        <ol className="flex flex-col gap-2.5 rounded-[12px] bg-secondary/60 p-4">
          {guidance.steps.map((step, index) => (
            <li
              key={step}
              className="flex items-start gap-3 text-sm leading-5 text-foreground"
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <DialogFooter>
          <Button
            variant="outline"
            className="h-11 rounded-full"
            onClick={() => setManualOpen(false)}
          >
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
