"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { TopAppBar } from "@/components/layout/TopAppBar";
import { ProfileForm, type ProfileFormValues } from "@/components/forms/ProfileForm";
import { Skeleton } from "@/components/ui/skeleton";
import { readGuestMode } from "@/lib/guest/store";

export default function EditProfilPage() {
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

  const isGuest = mode === "guest";

  const handleSubmit = (_values: ProfileFormValues) => {
    void _values;
    router.push("/profil");
  };

  const handleCancel = () => {
    router.push("/profil");
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <TopAppBar title="Edit Profil" backHref="/profil" />
        <main className="flex flex-1 flex-col px-5">
          {mode === null ? (
            <div className="flex flex-1 flex-col" aria-busy="true">
              <div className="flex flex-col items-center py-6">
                <Skeleton className="h-32 w-32 rounded-full" />
              </div>
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-5 w-28" />
                  <Skeleton className="h-14 w-full rounded-lg" />
                </div>
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-5 w-12" />
                  <Skeleton className="h-14 w-full rounded-lg" />
                </div>
              </div>
              <Skeleton className="my-6 h-px w-full" />
              <div className="flex flex-col gap-4">
                <Skeleton className="h-7 w-24" />
                {Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="flex flex-col gap-2">
                    <Skeleton className="h-5 w-40" />
                    <Skeleton className="h-14 w-full rounded-lg" />
                  </div>
                ))}
              </div>
              <div className="sticky bottom-0 -mx-5 mt-6 border-t border-border bg-card px-5 py-4 shadow-[0px_-4px_6px_-1px_rgba(0,0,0,0.05)]">
                <div className="mx-auto flex max-w-md gap-3">
                  <Skeleton className="h-12 flex-1 rounded-lg" />
                  <Skeleton className="h-12 flex-1 rounded-lg" />
                </div>
              </div>
            </div>
          ) : (
            <ProfileForm
              initialFullName={isGuest ? "" : "UMKM Digital"}
              initialEmail={isGuest ? "" : "umkm.digital@example.com"}
              onSubmit={handleSubmit}
              onCancel={handleCancel}
            />
          )}
        </main>
      </div>
    </div>
  );
}
