"use client";

import type { HTMLAttributes } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, LogIn, RefreshCw, UserRound } from "lucide-react";

import { TopAppBarSurface } from "@/components/layout/TopAppBarSurface";
import { getShellWidthClass } from "@/components/layout/shell-width";
import { ProfileEditActionBar } from "@/components/profile/ProfileEditActionBar";
import { ProfileEditForm } from "@/components/profile/ProfileEditForm";
import { ProfileAvatar } from "@/components/profile/ProfileAvatar";
import { ProfileSessionRecovery } from "@/components/profile/ProfileSessionRecovery";
import { resolveProfileAuthView } from "@/components/profile/profile-auth-view";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import { useProfileData } from "@/hooks/use-profile-data";
import { useProfilePassword } from "@/hooks/use-profile-password";

export default function EditProfilPage() {
  const router = useRouter();
  const auth = useAuthSession();
  const profileData = useProfileData();
  const password = useProfilePassword();
  const authView = resolveProfileAuthView(auth.status);

  const handleCancel = () => {
    router.push("/profil");
  };

  const handleContinueAsGuest = async () => {
    await auth.continueAsGuest();
    router.replace("/beranda");
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <TopAppBarSurface title="Edit Profil" backHref="/profil" width="compact" />
      <main className="flex flex-1 flex-col">
        {authView === "skeleton" ? (
          <div className="flex flex-1 flex-col" aria-busy="true">
            <ProfileEditContentShell>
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
            </ProfileEditContentShell>
            <ProfileEditActionBar>
              <Skeleton className="h-12 flex-1 rounded-lg" />
              <Skeleton className="h-12 flex-1 rounded-lg" />
            </ProfileEditActionBar>
          </div>
        ) : authView === "expired" || authView === "error" ? (
          <ProfileEditContentShell className="py-6">
            <ProfileSessionRecovery
              state={authView}
              sessionError={auth.error}
              loginHref="/login?next=%2Fprofil%2Fedit"
              onRetry={auth.refresh}
              onContinueAsGuest={handleContinueAsGuest}
            />
          </ProfileEditContentShell>
        ) : authView === "guest" ? (
          <ProfileEditContentShell className="items-center justify-center py-10">
            <ProfileAvatar name="Pengguna Tamu" size="lg" />
            <Card className="mt-6 w-full border-border px-5 py-6 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                <UserRound className="h-5 w-5" aria-hidden />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-foreground">
                Profil akun belum tersedia
              </h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                Anda sedang menggunakan mode tamu. Masuk atau daftar agar nama
                profil dan keamanan akun dapat dikelola.
              </p>
              <div className="mt-5 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
                <Button asChild className="h-11 rounded-lg font-semibold">
                  <Link href="/login">
                    <LogIn className="h-4 w-4" aria-hidden />
                    Masuk
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 rounded-lg border-primary font-semibold text-primary hover:bg-primary/5 hover:text-primary"
                  onClick={handleCancel}
                >
                  Kembali ke Akun
                </Button>
              </div>
            </Card>
          </ProfileEditContentShell>
        ) : profileData.loading ? (
          <ProfileEditContentShell
            className="items-center justify-center py-12 text-center"
            role="status"
            aria-live="polite"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Loader2 className="h-7 w-7 animate-spin" aria-hidden />
            </div>
            <p className="mt-4 text-sm font-medium text-foreground">
              Memuat profil akun...
            </p>
          </ProfileEditContentShell>
        ) : !profileData.profile ? (
          <ProfileEditContentShell>
            <ErrorState
              icon={<RefreshCw className="h-5 w-5" aria-hidden />}
              title="Profil belum dapat dimuat"
              description={profileData.error ?? "Data profil akun tidak tersedia."}
              retryLabel="Muat ulang profil"
              onRetry={() => {
                void profileData.refresh().catch(() => undefined);
              }}
              action={
                <Button type="button" variant="ghost" onClick={handleCancel}>
                  Kembali ke Akun
                </Button>
              }
              className="flex-1"
            />
          </ProfileEditContentShell>
        ) : (
          <ProfileEditForm
            profile={profileData.profile}
            profileError={profileData.error}
            passwordError={password.error?.message ?? null}
            passwordPending={password.pending}
            updateProfile={profileData.update}
            changePassword={password.changePassword}
            clearPasswordError={password.clearError}
            refreshAuth={auth.refresh}
            onCancel={handleCancel}
          />
        )}
      </main>
    </div>
  );
}

function ProfileEditContentShell({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-1 flex-col px-5",
        getShellWidthClass("compact"),
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
