"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import { AuthForm, type AuthFormValues } from "@/components/forms/AuthForm";
import { resolveAuthCallbackRedirect } from "@/lib/auth/callback";
import { signUp } from "@/lib/auth/client";
import { refreshSessionAfterAuthentication } from "@/lib/auth/form-flow";

export default function RegisterPage() {
  return (
    <React.Suspense>
      <RegisterContent />
    </React.Suspense>
  );
}

function RegisterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refresh } = useAuthSession();
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [confirmationRequired, setConfirmationRequired] =
    React.useState(false);
  const redirectTarget = resolveAuthCallbackRedirect(searchParams.get("next"));

  const handleSubmit = async (values: AuthFormValues) => {
    if (submitting) return;
    setSubmitting(true);
    setFormError(null);

    try {
      const { data, error } = await signUp(
        values.email,
        values.password,
        values.fullName,
      );
      if (error) {
        setFormError(
          "Pendaftaran belum berhasil. Periksa kembali data Anda dan coba lagi.",
        );
        return;
      }

      if (data.session === null) {
        setConfirmationRequired(true);
        return;
      }

      const refreshResult = await refreshSessionAfterAuthentication(refresh);
      if (!refreshResult.ok) {
        setFormError(refreshResult.message);
        return;
      }
      router.replace(redirectTarget);
    } catch {
      setFormError(
        "Pendaftaran belum berhasil. Periksa kembali data Anda dan coba lagi.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthForm
      mode="register"
      onSubmit={handleSubmit}
      backHref="/"
      submitting={submitting}
      formError={formError}
      confirmationRequired={confirmationRequired}
    />
  );
}
