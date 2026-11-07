"use client";

import { useCallback, useState } from "react";
import type { HandoffProgression } from "@/lib/google-maps/handoff-progress";
import {
  readHandoffProgression,
  writeHandoffProgression,
} from "@/lib/google-maps/handoff-session";

interface StoredHandoffProgression {
  identity: string | null;
  progression: HandoffProgression | null;
}

function readStored(identity: string | null): StoredHandoffProgression {
  if (!identity || typeof window === "undefined") return { identity, progression: null };
  return { identity, progression: readHandoffProgression(window.sessionStorage, identity) };
}

export function useHandoffProgression(identity: string | null) {
  const [stored, setStored] = useState<StoredHandoffProgression>(() => readStored(identity));
  let current = stored;
  if (stored.identity !== identity) {
    current = readStored(identity);
    setStored(current);
  }

  const update = useCallback(
    (next: HandoffProgression) => {
      if (!identity || next.identity !== identity) return;
      setStored({ identity, progression: next });
      if (typeof window !== "undefined") writeHandoffProgression(window.sessionStorage, next);
    },
    [identity],
  );

  return [current.progression, update] as const;
}
