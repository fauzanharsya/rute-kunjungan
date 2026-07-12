"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ClipboardList,
  Users,
  History,
  Plus,
  MapPin,
  Clock,
  Route as RouteIcon,
} from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useGuestData } from "@/hooks/use-guest-data";
import { useRouteDraft } from "@/hooks/use-route-draft";
import { formatDistanceKm, formatDurationMinutes } from "@/lib/routes/estimates";
import type { OptimizedRouteResult } from "@/types/domain";

export default function BerandaPage() {
  const router = useRouter();
  const { history, loading } = useGuestData();
  const { startNewDraft } = useRouteDraft();

  const handleStartRoute = () => {
    startNewDraft();
    router.push("/rute/titik-awal");
  };

  const recentHistory = history.slice(0, 3);

  return (
    <AppShell showBottomNav>
      <div className="flex flex-col gap-5 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-primary">
            <Users className="h-6 w-6" aria-hidden />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Selamat datang</p>
            <h1 className="text-lg font-bold tracking-tight text-foreground">
              Hai, UMKM!
            </h1>
          </div>
        </div>

        <Card className="border-border bg-secondary/50 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ClipboardList className="h-6 w-6" aria-hidden />
            </div>
            <div className="flex-1">
              <h2 className="text-sm font-semibold text-foreground">
                Rencana Hari Ini
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Belum ada rencana kunjungan aktif
              </p>
            </div>
          </div>
          <Button
            type="button"
            className="mt-4 h-11 w-full rounded-xl text-sm font-semibold"
            onClick={handleStartRoute}
          >
            <Plus className="h-4 w-4" aria-hidden />
            Buat Rencana Kunjungan
          </Button>
        </Card>

        <div>
          <h2 className="mb-3 text-sm font-semibold text-foreground">
            Aksi Cepat
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <Link
              href="/pelanggan"
              className="flex flex-col items-start gap-2 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Users className="h-5 w-5" aria-hidden />
              </div>
              <span className="text-sm font-medium text-foreground">
                Pelanggan
              </span>
            </Link>
            <Link
              href="/riwayat"
              className="flex flex-col items-start gap-2 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <History className="h-5 w-5" aria-hidden />
              </div>
              <span className="text-sm font-medium text-foreground">
                Riwayat
              </span>
            </Link>
          </div>
        </div>

        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">
              Riwayat Terakhir
            </h2>
            {history.length > 0 ? (
              <Link
                href="/riwayat"
                className="text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-sm"
              >
                Lihat semua
              </Link>
            ) : null}
          </div>

          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, i) => (
                <div
                  key={i}
                  className="h-20 animate-pulse rounded-xl border border-border bg-card"
                />
              ))}
            </div>
          ) : recentHistory.length === 0 ? (
            <EmptyState
              icon={<History className="h-6 w-6" aria-hidden />}
              title="Belum ada riwayat"
              description="Riwayat optimasi rute akan muncul di sini."
              size="sm"
            />
          ) : (
            <div className="space-y-3">
              {recentHistory.map((entry) => (
                <HistoryCard key={entry.routePlanId} entry={entry} />
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function HistoryCard({ entry }: { entry: OptimizedRouteResult }) {
  const customerCount = entry.orderedStops.filter(
    (stop) => stop.stopType === "customer",
  ).length;

  return (
    <Link
      href={`/riwayat/${entry.routePlanId}`}
      className="block rounded-xl border border-border bg-card p-4 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <RouteIcon className="h-5 w-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground">
            {customerCount} pelanggan
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <MapPin className="h-3 w-3" aria-hidden />
              {formatDistanceKm(entry.estimate.totalDistanceMeters)}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" aria-hidden />
              {formatDurationMinutes(entry.estimate.totalDurationSeconds)}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
