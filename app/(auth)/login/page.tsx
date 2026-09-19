"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import { AuthForm, type AuthFormValues } from "@/components/forms/AuthForm";
import { resolveAuthCallbackRedirect } from "@/lib/auth/callback";
import { signInWithGoogle, signInWithPassword } from "@/lib/auth/client";
import { refreshSessionAfterAuthentication } from "@/lib/auth/form-flow";

export default function LoginPage() {
  return (
    <React.Suspense>
      <LoginContent />
    </React.Suspense>
  );
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refresh } = useAuthSession();
  const [submitting, setSubmitting] = React.useState(false);
  const [googleSubmitting, setGoogleSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const redirectTarget = resolveAuthCallbackRedirect(searchParams.get("next"));
  const authError = searchParams.get("authError");
  const callbackError = authError
    ? authError === "confirmation_invalid"
      ? "Tautan konfirmasi tidak valid atau sudah kedaluwarsa. Silakan daftar kembali."
      : authError === "confirmation_failed"
        ? "Email belum berhasil dikonfirmasi. Silakan coba kembali dari tautan konfirmasi yang dikirim ke email Anda."
        : "Proses konfirmasi akun belum berhasil. Silakan coba masuk kembali."
    : null;

  const handleSubmit = async (values: AuthFormValues) => {
    if (submitting) return;
    setSubmitting(true);
    setFormError(null);

    try {
      const { data, error } = await signInWithPassword(
        values.email,
        values.password,
      );
      if (error || !data.session) {
        setFormError("Email atau kata sandi tidak sesuai.");
        return;
      }

      const refreshResult = await refreshSessionAfterAuthentication(refresh);
      if (!refreshResult.ok) {
        setFormError(refreshResult.message);
        return;
      }
      router.replace(redirectTarget);
    } catch {
      setFormError("Email atau kata sandi tidak sesuai.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (submitting || googleSubmitting) return;
    setGoogleSubmitting(true);
    setFormError(null);

    try {
      const { error } = await signInWithGoogle({
        next: searchParams.get("next"),
      });
      if (error) {
        setFormError("Belum berhasil masuk dengan Google. Silakan coba lagi.");
        return;
      }
    } catch {
      setFormError("Belum berhasil masuk dengan Google. Silakan coba lagi.");
    } finally {
      setGoogleSubmitting(false);
    }
  };

  return (
    <AuthForm
      mode="login"
      onSubmit={handleSubmit}
      onGoogleSignIn={handleGoogleSignIn}
      googleSubmitting={googleSubmitting}
      backHref="/"
      submitting={submitting}
      formError={formError ?? callbackError}
    />
  );
}
