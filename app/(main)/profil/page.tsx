"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  User,
  Pencil,
  Car,
  MapPin,
  LogOut,
  ChevronRight,
} from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
import { readGuestMode, writeGuestMode, clearGuestEnvelope } from "@/lib/guest/store";

export default function ProfilPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"guest" | "account" | null>(null);

  useEffect(() => {
    let isActive = true;

    queueMicrotask(() => {
      let nextMode: "guest" | "account" = "account";

      try {
        nextMode = readGuestMode() ?? "account";
      } catch {
        nextMode = "account";
      }

      if (isActive) setMode(nextMode);
    });

    return () => {
      isActive = false;
    };
  }, []);

  const isModeLoading = mode === null;
  const isGuest = mode === "guest";

  const displayName = isGuest ? "Pengguna Tamu" : "UMKM Digital";
  const displayEmail = isGuest
    ? "Masuk untuk menyimpan data secara permanen"
    : "umkm.digital@example.com";

  const handleLogout = () => {
    clearGuestEnvelope();
    writeGuestMode("guest");
    router.push("/");
  };

  return (
    <AppShell showBottomNav contentWidth="max-w-2xl">
      <div className="flex flex-col gap-6 py-5">
        <h1 className="text-xl font-bold tracking-tight text-primary">Akun</h1>

        <Card className="relative overflow-hidden border-border p-0">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-primary/5"
            aria-hidden
          />
          <div
            className="relative flex flex-col items-center px-5 pb-5 pt-6"
            aria-busy={isModeLoading}
          >
            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-background bg-accent shadow-md">
              <User className="h-10 w-10 text-muted-foreground" aria-hidden />
            </div>
            {isModeLoading ? (
              <div className="mt-3 flex flex-col items-center">
                <Skeleton className="h-6 w-32" />
                <Skeleton className="mt-1 h-5 w-64 max-w-full" />
                <Skeleton className="mt-3 h-5 w-20 rounded-full" />
              </div>
            ) : (
              <>
                <h2 className="mt-3 text-lg font-semibold text-foreground">
                  {displayName}
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {displayEmail}
                </p>
                {isGuest ? (
                  <Badge
                    variant="secondary"
                    className="mt-3 bg-secondary text-secondary-foreground"
                  >
                    Mode Tamu
                  </Badge>
                ) : (
                  <Badge className="mt-3 bg-[#1a8548] text-[#f6fff4]">
                    Pro Member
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
          <Card className="border-border p-0">
            <Link
              href="/profil/edit"
              className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
          <Card className="border-border p-0">
            <Link
              href="/pengaturan"
              className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
              className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <MapPin className="h-4 w-4" aria-hidden />
              </div>
              <span className="flex-1 text-base text-foreground">
                Alamat Tersimpan
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
            </Link>
          </Card>
        </div>

        <div className="pt-2">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="h-14 w-full rounded-xl border-destructive text-base font-semibold text-destructive hover:bg-destructive/5"
              >
                <LogOut className="h-4 w-4" aria-hidden />
                Keluar
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Keluar dari Akun</AlertDialogTitle>
                <AlertDialogDescription>
                  {isGuest
                    ? "Apakah Anda yakin ingin keluar? Semua data tamu akan dihapus dari perangkat ini dan tidak dapat dikembalikan."
                    : "Apakah Anda yakin ingin keluar? Anda dapat masuk kembali kapan saja."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Batal</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleLogout}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Keluar
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </AppShell>
  );
}
