"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";

import { ForgotPasswordForm } from "@/components/forms/PasswordRecoveryForms";

export default function ForgotPasswordPage() {
  return (
    <React.Suspense>
      <ForgotPasswordContent />
    </React.Suspense>
  );
}

function ForgotPasswordContent() {
  const searchParams = useSearchParams();

  return (
    <ForgotPasswordForm invalidLink={searchParams.get("status") === "invalid"} />
  );
}
