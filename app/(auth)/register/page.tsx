"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { AuthForm, type AuthFormValues } from "@/components/forms/AuthForm";
import { GuestImportPrompt } from "@/components/auth/GuestImportPrompt";
import { writeGuestMode, readGuestEnvelope } from "@/lib/guest/store";
import { hasMeaningfulGuestData } from "@/lib/guest/types";

export default function RegisterPage() {
  const router = useRouter();
  const [showImportPrompt, setShowImportPrompt] = React.useState(false);

  const handleSubmit = (_values: AuthFormValues) => {
    // Auth backend not yet connected — UI-only flow.
    // After successful Supabase register, check for guest data to import.
    try {
      const result = readGuestEnvelope();
      if (hasMeaningfulGuestData(result.envelope)) {
        setShowImportPrompt(true);
        return;
      }
    } catch {
      // No guest data or storage unavailable — proceed to dashboard.
    }
    writeGuestMode("account");
    router.push("/beranda");
  };

  const handleImport = () => {
    // Guest import API handles the actual import.
    // For now, switch to account mode and proceed.
    setShowImportPrompt(false);
    writeGuestMode("account");
    router.push("/beranda");
  };

  const handleDecline = () => {
    setShowImportPrompt(false);
    writeGuestMode("account");
    router.push("/beranda");
  };

  return (
    <>
      <AuthForm
        mode="register"
        onSubmit={handleSubmit}
        backHref="/"
      />
      <GuestImportPrompt
        open={showImportPrompt}
        onImport={handleImport}
        onDecline={handleDecline}
      />
    </>
  );
}
