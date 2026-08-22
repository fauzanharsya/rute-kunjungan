"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { History } from "lucide-react";

import { HistoryDetail } from "@/components/history/HistoryDetail";
import { getShellWidthClass } from "@/components/layout/shell-width";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { Button } from "@/components/ui/button";
import { DeleteHistoryDialog } from "@/components/history/DeleteHistoryDialog";
import { useRouteHistory } from "@/hooks/use-route-history";
import { RouteHistoryClientError } from "@/lib/route-history/errors";

export default function RiwayatDetailPage({
  params,
}: {
  params: Promise<{ routePlanId: string }>;
}) {
  const router = useRouter();
  const {
    mode,
    detail,
    detailLoading,
    detailError,
    deletingRoutePlanId,
    deleteError,
    getDetail,
    deleteHistory,
  } = useRouteHistory();
  const [routePlanId, setRoutePlanId] = React.useState<string>("");
  const [notFoundRoutePlanId, setNotFoundRoutePlanId] = React.useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = React.useState(false);

  React.useEffect(() => {
    params.then((p) => setRoutePlanId(p.routePlanId));
  }, [params]);

  React.useEffect(() => {
    if (!routePlanId || mode === null) return;
    let current = true;
    void getDetail(routePlanId)
      .then(() => {
        if (current) setNotFoundRoutePlanId(null);
      })
      .catch((loadError: unknown) => {
        if (
          current &&
          loadError instanceof RouteHistoryClientError &&
          (loadError.code === "NOT_FOUND" || loadError.status === 404)
        ) {
          setNotFoundRoutePlanId(routePlanId);
        }
      });
    return () => {
      current = false;
    };
  }, [getDetail, mode, routePlanId]);

  const notFound = notFoundRoutePlanId === routePlanId;

  if (
    mode === null ||
    detailLoading ||
    !routePlanId ||
    ((!detail || detail.routePlanId !== routePlanId) &&
      !detailError &&
      !notFound)
  ) {
    return (
      <div className="flex min-h-dvh bg-background">
        <div
          className={`mx-auto flex w-full ${getShellWidthClass("wide")} flex-1 items-center justify-center px-5`}
        >
          <LoadingState label="Memuat detail riwayat..." />
        </div>
      </div>
    );
  }

  if (detailError && !notFound) {
    return (
      <div className="flex min-h-dvh bg-background">
        <div
          className={`mx-auto flex w-full ${getShellWidthClass("wide")} flex-1 items-center justify-center px-5`}
        >
          <EmptyState
            icon={<History className="h-6 w-6" aria-hidden />}
            title="Gagal memuat riwayat"
            description={detailError}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button type="button" size="sm" onClick={() => void getDetail(routePlanId).catch(() => undefined)}>
                  Coba Lagi
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => router.push("/riwayat")}>
                  Kembali ke Riwayat
                </Button>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  if (notFound || !detail || detail.routePlanId !== routePlanId) {
    return (
      <div className="flex min-h-dvh bg-background">
        <div
          className={`mx-auto flex w-full ${getShellWidthClass("wide")} flex-1 items-center justify-center px-5`}
        >
          <EmptyState
            icon={<History className="h-6 w-6" aria-hidden />}
            title="Riwayat tidak ditemukan"
            description="Riwayat mungkin telah dihapus atau ID tidak valid."
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => router.push("/riwayat")}
              >
                Kembali ke Riwayat
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  const handleDelete = async () => {
    try {
      await deleteHistory(routePlanId);
    } catch {
      return;
    }
    setDeleteOpen(false);
    router.replace("/riwayat");
  };

  return (
    <>
      <HistoryDetail
        result={detail}
        onBack={() => router.push("/riwayat")}
        onDelete={() => setDeleteOpen(true)}
      />
      <DeleteHistoryDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onConfirm={handleDelete}
        deleting={deletingRoutePlanId === routePlanId}
        error={deleteError}
      />
    </>
  );
}
