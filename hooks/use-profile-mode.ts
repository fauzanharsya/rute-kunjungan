"use client";

import { useEffect, useState } from "react";

import { readGuestMode } from "@/lib/guest/store";

export function useProfileMode(): "guest" | "account" | null {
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

  return mode;
}
