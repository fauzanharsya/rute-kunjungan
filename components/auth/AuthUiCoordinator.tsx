"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { AlertTriangle, Loader2, LogIn, RefreshCw, UserRound } from "lucide-react";

import { GuestImportPrompt } from "@/components/auth/GuestImportPrompt";
import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  GuestImportClientError,
  finalizeCommittedGuestImportLocally,
  importGuestEnvelope,
} from "@/lib/auth/import-guest-client";
import {
  GUEST_IMPORT_REQUEST_EVENT,
  notifyGuestImportSettled,
} from "@/components/auth/guest-import-events";
import {
  canImportGuestData,
  recordImportComplete,
  recordImportPrompt,
  shouldPromptImport,
} from "@/lib/guest/import-state";
import { readGuestEnvelope } from "@/lib/guest/store";
import { isCacheAuthorizationError } from "@/lib/data/identity-cache";

const mainRouteRoots = [
  "/beranda",
  "/pelanggan",
  "/pengaturan",
  "/profil",
  "/riwayat",
  "/rute",
] as const;

function isMainRoute(pathname: string): boolean {
  return mainRouteRoots.some(
    (root) => pathname === root || pathname.startsWith(`${root}/`),
  );
}

export function AuthUiCoordinator() {
  const router = useRouter();
  const pathname = usePathname();
  const {
    status,
    user,
    error: sessionError,
    refresh,
    continueAsGuest,
  } = useAuthSession();
  const promptedUserRef = React.useRef<string | null>(null);
  const [importUserId, setImportUserId] = React.useState<string | null>(null);
  const [importing, setImporting] = React.useState(false);
  const [importError, setImportError] = React.useState<string | null>(null);
  const [recovering, setRecovering] = React.useState<
    "retry" | "guest" | null
  >(null);
  const [recoveryError, setRecoveryError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (status === "anonymous" || status === "expired" || status === "error") {
      promptedUserRef.current = null;
      return;
    }
    if (status !== "authenticated" || !user) return;
    if (!isMainRoute(pathname)) return;
    if (promptedUserRef.current === user.id) return;

    promptedUserRef.current = user.id;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        if (shouldPromptImport(user.id)) setImportUserId(user.id);
      } catch {
        setImportUserId(null);
      }
    });

    return () => {
      active = false;
    };
  }, [pathname, status, user]);

  React.useEffect(() => {
    const handleRequest = () => {
      if (status !== "authenticated" || !user || !canImportGuestData(user.id)) return;
      setImportError(null);
      setImportUserId(user.id);
    };
    window.addEventListener(GUEST_IMPORT_REQUEST_EVENT, handleRequest);
    return () => window.removeEventListener(GUEST_IMPORT_REQUEST_EVENT, handleRequest);
  }, [status, user]);

  const handleImport = async () => {
    if (
      !importUserId ||
      importing ||
      status !== "authenticated" ||
      !user ||
      user.id !== importUserId
    ) {
      return;
    }
    const verifiedImportUserId = user.id;
    setImporting(true);
    setImportError(null);

    try {
      const snapshot = readGuestEnvelope().envelope;
      await importGuestEnvelope(verifiedImportUserId, snapshot);
      finalizeCommittedGuestImportLocally(
        verifiedImportUserId,
        recordImportComplete,
      );
      setImportUserId(null);
      notifyGuestImportSettled();
    } catch (importFailure) {
      if (importFailure instanceof GuestImportClientError) {
        setImportError(
          importFailure.status === 409
            ? "Data tamu ini berbeda dari data yang sebelumnya sudah diimpor. Impor tambahan belum didukung, tetapi data lokal Anda tetap aman."
            : importFailure.message,
        );
      } else {
        setImportError("Data tamu belum berhasil diimpor. Silakan coba lagi.");
      }
      if (isCacheAuthorizationError(importFailure)) {
        setImportUserId(null);
        try {
          await refresh();
        } catch {
          setRecoveryError("Akun belum dapat dimuat. Silakan coba lagi.");
        }
      }
    } finally {
      setImporting(false);
    }
  };

  const handleDeclineImport = () => {
    if (!importUserId || importing) return;
    setImportError(null);
    try {
      recordImportPrompt(importUserId);
      setImportUserId(null);
      notifyGuestImportSettled();
    } catch {
      setImportError("Pilihan belum dapat disimpan. Silakan coba lagi.");
    }
  };

  const handleRetry = async () => {
    if (recovering) return;
    setRecovering("retry");
    setRecoveryError(null);
    try {
      await refresh();
    } catch {
      setRecoveryError("Akun belum dapat dimuat. Silakan coba lagi.");
    } finally {
      setRecovering(null);
    }
  };

  const handleContinueAsGuest = async () => {
    if (recovering) return;
    setRecovering("guest");
    setRecoveryError(null);
    try {
      await continueAsGuest();
      router.replace("/beranda");
    } catch {
      setRecoveryError("Tidak dapat beralih ke mode tamu. Silakan coba lagi.");
    } finally {
      setRecovering(null);
    }
  };

  const handleLogin = () => {
    router.push(`/login?next=${encodeURIComponent(pathname)}`);
  };

  const recoveryOpen =
    isMainRoute(pathname) && (status === "expired" || status === "error");
  const isExpired = status === "expired";

  return (
    <>
      <GuestImportPrompt
        open={importUserId !== null && isMainRoute(pathname)}
        importing={importing}
        error={importError}
        onImport={() => void handleImport()}
        onDecline={handleDeclineImport}
      />

      <Dialog open={recoveryOpen} onOpenChange={() => undefined}>
        <DialogContent className="max-w-sm gap-6 rounded-2xl p-6">
          <DialogHeader className="space-y-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <AlertTriangle className="h-7 w-7" aria-hidden />
            </div>
            <DialogTitle className="text-center text-lg font-bold">
              {isExpired ? "Sesi Anda Berakhir" : "Akun Belum Dapat Dimuat"}
            </DialogTitle>
            <DialogDescription className="text-center text-sm leading-relaxed text-muted-foreground">
              {isExpired
                ? "Masuk kembali untuk melanjutkan dengan data akun. Data akun tidak dialihkan otomatis ke mode tamu."
                : "Kami tidak dapat menyiapkan data akun saat ini. Coba muat ulang atau masuk kembali."}
            </DialogDescription>
          </DialogHeader>

          {sessionError || recoveryError ? (
            <p
              role="alert"
              aria-live="assertive"
              className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
            >
              {recoveryError ?? sessionError}
            </p>
          ) : null}

          <div className="flex flex-col gap-3">
            {!isExpired ? (
              <Button
                type="button"
                className="h-12 rounded-xl"
                onClick={() => void handleRetry()}
                disabled={recovering !== null}
              >
                {recovering === "retry" ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <RefreshCw className="h-4 w-4" aria-hidden />
                )}
                Coba Lagi
              </Button>
            ) : null}
            <Button
              type="button"
              variant={isExpired ? "default" : "outline"}
              className="h-12 rounded-xl"
              onClick={handleLogin}
              disabled={recovering !== null}
            >
              <LogIn className="h-4 w-4" aria-hidden />
              Masuk Kembali
            </Button>
            {isExpired ? (
              <Button
                type="button"
                variant="outline"
                className="h-12 rounded-xl"
                onClick={() => void handleContinueAsGuest()}
                disabled={recovering !== null}
              >
                {recovering === "guest" ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <UserRound className="h-4 w-4" aria-hidden />
                )}
                Lanjut sebagai Tamu
              </Button>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
