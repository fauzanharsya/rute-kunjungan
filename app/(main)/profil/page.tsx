"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Pencil,
  Car,
  MapPin,
  LogOut,
  LogIn,
  UserPlus,
  ChevronRight,
  Loader2,
  Import,
  CircleCheck,
} from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ProfileAvatar } from "@/components/profile/ProfileAvatar";
import { ProfileSessionRecovery } from "@/components/profile/ProfileSessionRecovery";
import { AccountInstallAction } from "@/components/pwa/AccountInstallAction";
import { resolveProfileAuthView } from "@/components/profile/profile-auth-view";
import { useProfileData } from "@/hooks/use-profile-data";
import { clearGuestMode, clearGuestEnvelope } from "@/lib/guest/store";
import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import {
  GUEST_IMPORT_SETTLED_EVENT,
  requestGuestImport,
} from "@/components/auth/guest-import-events";
import { canImportGuestData, getGuestImportedAt } from "@/lib/guest/import-state";

function formatImportDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export default function ProfilPage() {
  const router = useRouter();
  const { profile, loading, error, refresh } = useProfileData();
  const auth = useAuthSession();
  const [logoutOpen, setLogoutOpen] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);
  const [logoutError, setLogoutError] = React.useState<string | null>(null);

  const authView = resolveProfileAuthView(auth.status);
  const isGuest = authView === "guest";
  const accountUserId = authView === "account" ? (auth.user?.id ?? null) : null;
  const [guestImportAvailable, setGuestImportAvailable] = React.useState(false);
  const [guestImportedAt, setGuestImportedAt] = React.useState<string | null>(null);

  React.useEffect(() => {
    const refreshAvailability = () => {
      setGuestImportAvailable(accountUserId !== null && canImportGuestData(accountUserId));
      setGuestImportedAt(accountUserId !== null ? getGuestImportedAt(accountUserId) : null);
    };
    refreshAvailability();
    window.addEventListener(GUEST_IMPORT_SETTLED_EVENT, refreshAvailability);
    return () => window.removeEventListener(GUEST_IMPORT_SETTLED_EVENT, refreshAvailability);
  }, [accountUserId]);

  const displayName = isGuest ? "Pengguna Tamu" : (profile?.fullName ?? "");
  const displayEmail = isGuest
    ? "Masuk atau daftar untuk menyimpan data secara permanen."
    : (profile?.email ?? "");
  const logoutLabel = isGuest ? "Keluar dari Mode Tamu" : "Keluar";
  const logoutDialogTitle = isGuest
    ? "Keluar dari Mode Tamu"
    : "Keluar dari Akun";

  const handleLogout = async () => {
    if (loggingOut || (authView !== "account" && authView !== "guest")) return;
    setLoggingOut(true);
    setLogoutError(null);

    try {
      if (isGuest) {
        clearGuestMode();
        clearGuestEnvelope();
      } else {
        await auth.signOutLocal();
      }
      setLogoutOpen(false);
      router.push("/");
    } catch {
      setLogoutError(
        isGuest
          ? "Data tamu belum dapat dihapus. Silakan coba lagi."
          : "Akun belum berhasil keluar. Silakan coba lagi.",
      );
    } finally {
      setLoggingOut(false);
    }
  };

  const handleContinueAsGuest = async () => {
    await auth.continueAsGuest();
    router.replace("/beranda");
  };

  if (authView === "skeleton") {
    return (
      <AppShell showBottomNav={false} width="standard">
        <div className="flex flex-col gap-6 py-5" aria-busy="true">
          <Skeleton className="h-7 w-20" />
          <Card className="flex flex-col items-center border-border px-5 py-6">
            <Skeleton className="h-24 w-24 rounded-full" />
            <Skeleton className="mt-3 h-6 w-32" />
            <Skeleton className="mt-2 h-5 w-56 max-w-full" />
            <Skeleton className="mt-3 h-5 w-24 rounded-full" />
          </Card>
        </div>
      </AppShell>
    );
  }

  if (authView === "expired" || authView === "error") {
    return (
      <AppShell showBottomNav={false} width="standard">
        <div className="flex flex-col gap-6 py-5">
          <h1 className="text-xl font-bold tracking-tight text-primary">Akun</h1>
          <ProfileSessionRecovery
            state={authView}
            sessionError={auth.error}
            loginHref="/login?next=%2Fprofil"
            onRetry={auth.refresh}
            onContinueAsGuest={handleContinueAsGuest}
          />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell showBottomNav width="standard">
      <div className="flex flex-col gap-6 py-5">
        <h1 className="text-xl font-bold tracking-tight text-primary">Akun</h1>

        <Card className="relative overflow-hidden border-border p-0">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-primary/5"
            aria-hidden
          />
          <div
            className="relative flex flex-col items-center px-5 pb-5 pt-6"
            aria-busy={authView === "account" && loading}
          >
            {authView === "account" && loading ? (
              <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-background bg-accent text-primary shadow-md">
                <Loader2 className="h-7 w-7 animate-spin" aria-hidden />
              </div>
            ) : error && authView === "account" ? null : (
              <ProfileAvatar name={displayName} />
            )}
            {authView === "account" && loading ? (
              <p className="mt-4 text-sm font-medium text-muted-foreground">
                Memuat profil akun...
              </p>
            ) : error && authView === "account" ? (
              <ErrorState
                title="Profil belum dapat dimuat"
                description={error}
                retryLabel="Muat ulang profil"
                onRetry={() => {
                  void refresh().catch(() => undefined);
                }}
                className="py-2"
              />
            ) : (
              <>
                <h2 className="mt-3 text-lg font-semibold text-foreground">
                  {displayName}
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {displayEmail}
                </p>
                {isGuest ? (
                  <>
                    <Badge
                      variant="secondary"
                      className="mt-3 bg-secondary text-secondary-foreground"
                    >
                      Mode Tamu
                    </Badge>
                    <div className="mt-4 grid w-full max-w-sm grid-cols-1 gap-2 min-[360px]:grid-cols-2">
                      <Button asChild className="h-11 rounded-lg font-semibold">
                        <Link href="/login">
                          <LogIn className="h-4 w-4" aria-hidden />
                          Masuk
                        </Link>
                      </Button>
                      <Button
                        asChild
                        variant="outline"
                        className="h-11 rounded-lg border-primary font-semibold text-primary hover:bg-primary/10 hover:text-primary"
                      >
                        <Link href="/register">
                          <UserPlus className="h-4 w-4" aria-hidden />
                          Daftar Akun
                        </Link>
                      </Button>
                    </div>
                  </>
                ) : (
                  <Badge className="mt-3 bg-[#1a8548] text-[#f6fff4] shadow-sm">
                    Akun Terdaftar
                  </Badge>
                )}
              </>
            )}
          </div>
        </Card>

        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Profil &amp; Usaha
          </h3>
          <Card className="overflow-hidden border-border p-0">
            <Link
              href="/profil/edit"
              className="flex min-h-14 items-center gap-3 px-4 py-3 text-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Pencil className="h-4 w-4" aria-hidden />
              </div>
              <span className="flex-1 text-base text-foreground">
                Edit Profil
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
            </Link>
          </Card>
        </div>

        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Pengaturan
          </h3>
          <Card className="overflow-hidden border-border p-0">
            <Link
              href="/pengaturan"
              className="flex min-h-14 items-center gap-3 px-4 py-3 text-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Car className="h-4 w-4" aria-hidden />
              </div>
              <span className="flex-1 text-base text-foreground">
                Pengaturan Kendaraan
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
            </Link>
            <div className="mx-4 border-t border-border" />
            <Link
              href="/profil/alamat"
              className="flex min-h-14 items-center gap-3 px-4 py-3 text-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <MapPin className="h-4 w-4" aria-hidden />
              </div>
              <span className="flex-1 text-base text-foreground">
                Alamat Tersimpan
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
            </Link>
            {guestImportAvailable ? (
              <>
                <div className="mx-4 border-t border-border" />
                <button
                  type="button"
                  onClick={requestGuestImport}
                  className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left text-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Import className="h-4 w-4" aria-hidden />
                  </div>
                  <span className="flex-1 text-base text-foreground">
                    Impor Data Tamu
                  </span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
                </button>
              </>
            ) : guestImportedAt ? (
              <>
                <div className="mx-4 border-t border-border" />
                <div className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <CircleCheck className="h-4 w-4" aria-hidden />
                  </div>
                  <div className="flex-1">
                    <p className="text-base text-foreground">Data Tamu Sudah Diimpor</p>
                    <p className="text-xs text-muted-foreground">
                      Disalin ke akun ini pada {formatImportDate(guestImportedAt)}. Perubahan data tamu setelah itu tidak ikut disalin.
                    </p>
                  </div>
                </div>
              </>
            ) : null}
          </Card>
        </div>

        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Aplikasi
          </h3>
          <Card className="overflow-hidden border-border p-0">
            <AccountInstallAction />
          </Card>
        </div>

        <div className="pt-2">
          <AlertDialog
            open={logoutOpen}
            onOpenChange={(open) => {
              if (loggingOut) return;
              setLogoutOpen(open);
              if (!open) setLogoutError(null);
            }}
          >
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                variant="outline"
                disabled={loggingOut}
                className="h-14 w-full rounded-xl border-destructive text-base font-semibold text-destructive hover:bg-destructive/5 hover:text-destructive"
              >
                <LogOut className="h-4 w-4" aria-hidden />
                {logoutLabel}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="w-[calc(100%-2rem)] rounded-2xl sm:w-full sm:rounded-2xl">
              <AlertDialogHeader>
                <AlertDialogTitle>{logoutDialogTitle}</AlertDialogTitle>
                <AlertDialogDescription>
                  {isGuest
                    ? "Apakah Anda yakin ingin keluar? Semua data tamu akan dihapus dari perangkat ini dan tidak dapat dikembalikan."
                    : "Apakah Anda yakin ingin keluar? Anda dapat masuk kembali kapan saja."}
                </AlertDialogDescription>
                {logoutError ? (
                  <p
                    role="alert"
                    aria-live="assertive"
                    className="text-sm text-destructive"
                  >
                    {logoutError}
                  </p>
                ) : null}
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={loggingOut}>
                  Batal
                </AlertDialogCancel>
                <AlertDialogAction
                  onClick={(event) => {
                    event.preventDefault();
                    void handleLogout();
                  }}
                  disabled={loggingOut}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {loggingOut ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : null}
                  {loggingOut ? "Memproses..." : logoutLabel}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </AppShell>
  );
}
