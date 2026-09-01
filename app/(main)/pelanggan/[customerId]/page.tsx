"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  User,
  MapPin,
  Phone,
  FileText,
  Pencil,
  Trash2,
  ExternalLink,
  Info,
  Users,
} from "lucide-react";

import { TopAppBarSurface } from "@/components/layout/TopAppBarSurface";
import { getShellWidthClass } from "@/components/layout/shell-width";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingState } from "@/components/ui/loading-state";
import { LocationMapPreview } from "@/components/map/LocationMapPreview";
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
import { useCustomers } from "@/hooks/use-customers";

export default function CustomerDetailPage({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const router = useRouter();
  const { customers, loading, ready, error, refresh, deleteCustomer } =
    useCustomers();
  const [customerId, setCustomerId] = React.useState<string>("");
  const [deleting, setDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const deletingRef = React.useRef(false);

  React.useEffect(() => {
    params.then((p) => setCustomerId(p.customerId));
  }, [params]);

  const customer = customers.find((c) => c.id === customerId);

  const handleEdit = () => {
    router.push(`/pelanggan/${customerId}/edit`);
  };

  const handleDelete = async () => {
    if (deletingRef.current || !ready) return;
    deletingRef.current = true;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteCustomer(customerId);
      router.push("/pelanggan");
    } catch (deleteError) {
      setDeleteError(
        deleteError instanceof Error
          ? deleteError.message
          : "Pelanggan belum berhasil dihapus.",
      );
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  };

  const rightAction = customer ? (
    <div className="flex gap-1">
      <button
        type="button"
        onClick={handleEdit}
        disabled={deleting}
        aria-label="Edit pelanggan"
        className="flex h-10 w-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
      >
        <Pencil className="h-4 w-4" aria-hidden />
      </button>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <button
            type="button"
            aria-label="Hapus pelanggan"
            disabled={deleting}
            className="flex h-10 w-10 items-center justify-center rounded-full text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Pelanggan</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menghapus pelanggan{" "}
              <span className="font-semibold text-foreground">
                {customer.name}
              </span>
              ? Tindakan ini tidak dapat dibatalkan. Riwayat rute yang sudah
              tersimpan tidak akan terpengaruh.
              {deleteError ? (
                <span
                  role="alert"
                  className="mt-3 block font-medium text-destructive"
                >
                  {deleteError} Coba lagi atau batalkan penghapusan.
                </span>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void handleDelete();
              }}
              disabled={deleting}
              aria-busy={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Menghapus..." : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  ) : undefined;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <TopAppBarSurface
        title="Detail Pelanggan"
        backHref="/pelanggan"
        rightAction={rightAction}
        width="form"
      />
      <div
        className={`mx-auto flex w-full ${getShellWidthClass("form")} flex-1 flex-col`}
      >
        <main className="flex flex-1 flex-col px-5 py-4">
          {!customerId || !ready || loading ? (
            <LoadingState label="Memuat data pelanggan..." />
          ) : !customer ? (
            error ? (
              <ErrorState
                title="Gagal memuat pelanggan"
                description={error}
                onRetry={() => void refresh().catch(() => undefined)}
              />
            ) : (
              <EmptyState
                icon={<Users className="h-6 w-6" aria-hidden />}
                title="Pelanggan tidak ditemukan"
                description="Pelanggan mungkin telah dihapus atau ID tidak valid."
                action={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => router.push("/pelanggan")}
                  >
                    Kembali ke Daftar Pelanggan
                  </Button>
                }
              />
            )
          ) : (
            <div className="flex flex-col gap-6">
              <Card className="border-border p-5">
                <div className="mb-4 flex items-center gap-2">
                  <User className="h-4 w-4 text-primary" aria-hidden />
                  <h2 className="text-base font-semibold text-primary">
                    Informasi Pelanggan
                  </h2>
                </div>

                <div className="space-y-4">
                  <DetailField
                    label="Nama Pelanggan"
                    value={customer.name}
                    icon={<User className="h-4 w-4" aria-hidden />}
                  />
                  <DetailField
                    label="Alamat Lengkap"
                    value={customer.address}
                    icon={<MapPin className="h-4 w-4" aria-hidden />}
                    multiline
                  />
                  <DetailField
                    label="Nomor Telepon (Opsional)"
                    value={customer.phone || "-"}
                    icon={<Phone className="h-4 w-4" aria-hidden />}
                  />
                  <DetailField
                    label="Catatan (Opsional)"
                    value={customer.notes || "-"}
                    icon={<FileText className="h-4 w-4" aria-hidden />}
                    multiline
                  />
                </div>
              </Card>

              <Card className="relative overflow-hidden border-border p-5">
                <div
                  className="pointer-events-none absolute right-0 top-0 h-32 w-32 rounded-bl-full bg-primary/5"
                  aria-hidden
                />
                <div className="relative mb-4 flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-primary" aria-hidden />
                  <h2 className="text-base font-semibold text-primary">
                    Lokasi Pelanggan
                  </h2>
                </div>

                <div className="relative space-y-4">
                  <div className="flex items-start gap-2 rounded-lg border border-border bg-secondary/50 p-3">
                    <Info
                      className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                    <p className="text-xs text-muted-foreground">
                      Lokasi ini digunakan untuk acuan rute kunjungan harian.
                    </p>
                  </div>

                  <LocationMapPreview
                    latitude={customer.latitude}
                    longitude={customer.longitude}
                    label={customer.name}
                    address={customer.address}
                    className="h-72 sm:h-80"
                  />

                  <Button
                    type="button"
                    variant="outline"
                    className="h-12 w-full rounded-lg border-primary text-sm font-semibold text-primary hover:bg-primary/5"
                    asChild
                  >
                    <a
                      href={`https://www.google.com/maps?q=${customer.latitude},${customer.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden />
                      Buka di Peta
                    </a>
                  </Button>
                </div>
              </Card>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

interface DetailFieldProps {
  label: string;
  value: string;
  icon?: React.ReactNode;
  multiline?: boolean;
}

function DetailField({ label, value, icon, multiline }: DetailFieldProps) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs text-foreground">{label}</p>
      <div className="flex items-start gap-2 rounded-lg border border-border bg-card p-3">
        {icon ? (
          <div className="mt-0.5 shrink-0 text-muted-foreground">{icon}</div>
        ) : null}
        <p
          className={
            multiline
              ? "whitespace-pre-wrap text-sm text-foreground"
              : "text-sm text-foreground"
          }
        >
          {value}
        </p>
      </div>
    </div>
  );
}
