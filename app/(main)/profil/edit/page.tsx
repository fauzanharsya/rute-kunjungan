"use client";

import { useRouter } from "next/navigation";

import { TopAppBar } from "@/components/layout/TopAppBar";
import { ProfileForm, type ProfileFormValues } from "@/components/forms/ProfileForm";
import { readGuestMode } from "@/lib/guest/store";

export default function EditProfilPage() {
  const router = useRouter();

  const mode = typeof window !== "undefined" ? readGuestMode() : null;
  const isGuest = mode === "guest";

  const handleSubmit = (_values: ProfileFormValues) => {
    // Profile backend not yet implemented — UI-only flow.
    // After successful profile update, redirect back to profile.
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
          <ProfileForm
            initialFullName={isGuest ? "" : "UMKM Digital"}
            initialEmail={isGuest ? "" : "umkm.digital@example.com"}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
          />
        </main>
      </div>
    </div>
  );
}
