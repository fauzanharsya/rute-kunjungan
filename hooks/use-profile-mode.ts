"use client";

import { useAuthSession } from "@/components/auth/AuthSessionProvider";

export function useProfileMode(): "guest" | "account" | null {
  const { status } = useAuthSession();
  if (status === "authenticated") return "account";
  if (status === "anonymous") return "guest";
  return null;
}
