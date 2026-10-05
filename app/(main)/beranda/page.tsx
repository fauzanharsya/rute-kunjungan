"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ClipboardList,
  Users,
  History,
  Plus,
} from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { HistoryCard } from "@/components/history/HistoryCard";
import { useHistoryDetailPreviews } from "@/components/history/use-history-detail-previews";
import { useRouteHistory } from "@/hooks/use-route-history";
import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import { getHomeGreetingName } from "@/lib/auth/identity";

export default function BerandaPage() {
  const router = useRouter();
  const auth = useAuthSession();
  const { mode, userId, history, loading, error, refresh, getDetail } = useRouteHistory();
  const greetingName = getHomeGreetingName({
    status:
      auth.status === "authenticated"
        ? "authenticated"
        : auth.status === "anonymous"
          ? "anonymous"
          : "pending",
    fullName: auth.profile?.fullName,
  });

  const handleStartRoute = () => {
    router.push("/rute");
  };

  const recentHistory = history.slice(0, 3);
  const recentPreviews = useHistoryDetailPreviews(
    recentHistory,
    `${mode ?? "pending"}:${userId ?? ""}`,
    getDetail,
  );

  return (
    <AppShell showBottomNav width="standard">
      <div className="flex flex-col gap-5 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
            <Users className="h-6 w-6" aria-hidden />
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <p className="text-sm text-muted-foreground">Selamat datang</p>
            <h1 className="flex text-lg font-bold tracking-tight text-foreground">
              <span className="mr-1 shrink-0">Hai,</span>
              <span className="min-w-0 truncate text-primary">{greetingName}</span>
              <span className="shrink-0">!</span>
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
          ) : error ? (
            <ErrorState
              title="Riwayat terakhir belum tersedia"
              description={error}
              onRetry={() => void refresh().catch(() => undefined)}
            />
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
                <HistoryCard
                  key={entry.routePlanId}
                  entry={entry}
                  detail={recentPreviews.details.get(entry.routePlanId)}
                  detailLoading={recentPreviews.loading && !recentPreviews.details.has(entry.routePlanId)}
                  detailUnavailable={recentPreviews.failedIds.has(entry.routePlanId)}
                  compact
                  onClick={() => router.push(`/riwayat/${entry.routePlanId}`)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
