"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { MapPinned, ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { GuestModeNotice } from "@/components/route/GuestModeNotice";
import { writeGuestMode } from "@/lib/guest/store";

export default function WelcomePage() {
  const router = useRouter();
  const [showGuestNotice, setShowGuestNotice] = useState(false);

  const handleGuestAccept = () => {
    writeGuestMode("guest");
    setShowGuestNotice(false);
    router.push("/beranda");
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5">
        <div className="flex flex-1 flex-col items-center justify-center py-12">
          <div className="mb-8 flex flex-col items-center gap-4">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-primary text-primary-foreground shadow-lg">
              <MapPinned className="h-10 w-10" aria-hidden />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-primary">
              Rute Kunjungan
            </h1>
            <p className="text-center text-sm text-muted-foreground">
              Optimasi rute kunjungan untuk UMKM Home Service
            </p>
          </div>

          <div className="mb-8 w-full rounded-xl border border-border bg-secondary/50 p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <MapPinned className="h-5 w-5" aria-hidden />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Rute kunjungan optimal
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Tentukan titik awal, pilih pelanggan, dan dapatkan urutan
                  kunjungan terdekat dengan estimasi jarak, waktu, dan biaya
                  bahan bakar.
                </p>
              </div>
            </div>
          </div>

          <div className="flex w-full flex-col gap-3">
            <Button
              type="button"
              variant="outline"
              className="h-12 rounded-xl text-sm font-semibold"
              asChild
            >
              <Link href="/login">Masuk</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-12 rounded-xl text-sm font-semibold"
              asChild
            >
              <Link href="/register">Daftar Akun Baru</Link>
            </Button>

            <div className="my-2 flex items-center gap-3">
              <Separator className="flex-1" />
              <span className="text-xs font-medium text-muted-foreground">
                atau
              </span>
              <Separator className="flex-1" />
            </div>

            <Button
              type="button"
              className="h-12 rounded-xl text-sm font-semibold"
              onClick={() => setShowGuestNotice(true)}
            >
              Gunakan sebagai Tamu
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </div>

        <p className="pb-6 text-center text-xs text-muted-foreground">
          Dengan melanjutkan, Anda menyetujui ketentuan penggunaan aplikasi.
        </p>
      </div>

      <GuestModeNotice
        open={showGuestNotice}
        onAccept={handleGuestAccept}
        onCancel={() => setShowGuestNotice(false)}
      />
    </div>
  );
}
