"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Loader2, LogIn, RefreshCw, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface ProfileSessionRecoveryProps {
  state: "expired" | "error";
  sessionError: string | null;
  loginHref: string;
  onRetry: () => Promise<void>;
  onContinueAsGuest: () => Promise<void>;
}

type RecoveryAction = "retry" | "guest" | null;

export function ProfileSessionRecovery({
  state,
  sessionError,
  loginHref,
  onRetry,
  onContinueAsGuest,
}: ProfileSessionRecoveryProps) {
  const [activeAction, setActiveAction] = React.useState<RecoveryAction>(null);
  const [recoveryError, setRecoveryError] = React.useState<string | null>(null);
  const expired = state === "expired";

  const runRecovery = async (
    action: Exclude<RecoveryAction, null>,
    operation: () => Promise<void>,
  ) => {
    if (activeAction) return;
    setActiveAction(action);
    setRecoveryError(null);
    try {
      await operation();
    } catch {
      setRecoveryError(
        action === "guest"
          ? "Tidak dapat beralih ke mode tamu. Silakan coba lagi."
          : "Verifikasi akun belum berhasil. Silakan coba lagi atau masuk kembali.",
      );
    } finally {
      setActiveAction(null);
    }
  };

  return (
    <Card className="relative overflow-hidden border-border p-0">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-primary/5"
        aria-hidden
      />
      <div className="relative flex flex-col items-center px-5 py-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-sm">
          <AlertTriangle className="h-8 w-8" aria-hidden />
        </div>
        <h2 className="mt-5 text-lg font-bold tracking-tight text-foreground">
          {expired ? "Sesi Anda Berakhir" : "Akun Belum Dapat Diverifikasi"}
        </h2>
        <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
          {expired
            ? "Masuk kembali untuk menggunakan data akun. Aplikasi tidak akan beralih atau menampilkan data tamu tanpa pilihan Anda."
            : "Kami tidak dapat memastikan identitas akun saat ini. Data akun dan data tamu disembunyikan sampai verifikasi berhasil."}
        </p>

        {recoveryError || sessionError ? (
          <p
            role="alert"
            aria-live="assertive"
            className="mt-5 w-full max-w-sm rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-left text-sm text-destructive"
          >
            {recoveryError ?? sessionError}
          </p>
        ) : null}

        <div className="mt-6 flex w-full max-w-sm flex-col gap-3">
          <Button
            type="button"
            className="h-12 rounded-xl font-semibold"
            onClick={() => void runRecovery("retry", onRetry)}
            disabled={activeAction !== null}
          >
            {activeAction === "retry" ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden />
            )}
            Coba Verifikasi Lagi
          </Button>
          <Button
            asChild
            variant="outline"
            className="h-12 rounded-xl border-primary font-semibold text-primary hover:bg-primary/5 hover:text-primary"
          >
            <Link
              href={loginHref}
              aria-disabled={activeAction !== null}
              tabIndex={activeAction !== null ? -1 : undefined}
              onClick={(event) => {
                if (activeAction !== null) event.preventDefault();
              }}
            >
              <LogIn className="h-4 w-4" aria-hidden />
              Masuk Kembali
            </Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="h-12 rounded-xl font-semibold text-muted-foreground"
            onClick={() => void runRecovery("guest", onContinueAsGuest)}
            disabled={activeAction !== null}
          >
            {activeAction === "guest" ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <UserRound className="h-4 w-4" aria-hidden />
            )}
            Lanjut sebagai Tamu
          </Button>
        </div>
      </div>
    </Card>
  );
}
