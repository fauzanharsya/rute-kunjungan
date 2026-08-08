"use client";

import { useState, useCallback, useEffect } from "react";
import type {
  RoutePlanDraft,
  RoutePlanDraftStep,
  LocationPoint,
  EndPointMode,
} from "@/types/domain";
import {
  readGuestEnvelope,
  writeGuestEnvelope,
  GuestStorageError,
  type GuestEnvelopeResult,
} from "@/lib/guest/store";

function createDraftId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 10);
  return `draft_${timestamp}${random}`;
}

export function createFreshDraft(): RoutePlanDraft {
  return {
    id: createDraftId(),
    currentStep: "start",
    startPoint: null,
    selectedCustomerIds: [],
    endPoint: null,
    endPointMode: "same_as_start",
    updatedAt: new Date().toISOString(),
  };
}

export interface UseRouteDraftReturn {
  /** The current draft, or null if none has been initialised. */
  draft: RoutePlanDraft | null;
  /** True while reading from localStorage on mount. */
  loading: boolean;
  /** Human-readable error message, or null. */
  error: string | null;
  /** Whether the loaded envelope had a version mismatch. */
  versionMismatch: boolean;

  /** Replace the start point and advance to the "customers" step. */
  setStartPoint: (point: LocationPoint) => void;
  /** Replace selected customer IDs and advance to the "end" step. */
  setSelectedCustomerIds: (ids: string[]) => void;
  /** Replace the end point (only meaningful when endPointMode !== "same_as_start"). */
  setEndPoint: (point: LocationPoint) => void;
  /** Switch between same-as-start and a different end location. */
  setEndPointMode: (mode: EndPointMode) => void;
  /** Manually jump to any step (for back-navigation or editing). */
  goToStep: (step: RoutePlanDraftStep) => void;
  /** Initialise a brand new draft (replaces any existing draft). */
  startNewDraft: () => void;
  /** Save current draft back to localStorage immediately. */
  persist: () => void;
  /** Clear the draft from both state and localStorage. */
  clearDraft: () => void;
}

function loadDraftData() {
  try {
    const result: GuestEnvelopeResult = readGuestEnvelope();
    return {
      draft: result.envelope.activeRouteDraft ?? null,
      versionMismatch: !!result.versionMismatch,
      error: null as string | null,
    };
  } catch (err) {
    return {
      draft: null,
      versionMismatch: false,
      error:
        err instanceof GuestStorageError
          ? err.message
          : "Gagal memuat draft rute.",
    };
  }
}

export function useRouteDraft(): UseRouteDraftReturn {
  const [draft, setDraft] = useState<RoutePlanDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [versionMismatch, setVersionMismatch] = useState(false);

  useEffect(() => {
    let active = true;

    queueMicrotask(() => {
      if (!active) return;
      const initial = loadDraftData();
      setDraft(initial.draft);
      setError(initial.error);
      setVersionMismatch(initial.versionMismatch);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  // Merge partial updates into draft and persist
  const updateDraft = useCallback(
    (updater: (prev: RoutePlanDraft) => RoutePlanDraft) => {
      setDraft((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        // Sync back to guest envelope
        try {
          const result = readGuestEnvelope();
          const envelope = {
            ...result.envelope,
            activeRouteDraft: next,
          };
          writeGuestEnvelope(envelope);
        } catch (err) {
          if (err instanceof GuestStorageError) {
            setError(err.message);
          }
        }
        return next;
      });
    },
    [],
  );

  const setStartPoint = useCallback(
    (point: LocationPoint) => {
      if (!draft) return;
      updateDraft((prev) => ({
        ...prev,
        startPoint: point,
        currentStep: "customers",
        updatedAt: new Date().toISOString(),
      }));
    },
    [draft, updateDraft],
  );

  const setSelectedCustomerIds = useCallback(
    (ids: string[]) => {
      if (!draft) return;
      updateDraft((prev) => ({
        ...prev,
        selectedCustomerIds: ids,
        currentStep: "end" as RoutePlanDraftStep,
        updatedAt: new Date().toISOString(),
      }));
    },
    [draft, updateDraft],
  );

  const setEndPoint = useCallback(
    (point: LocationPoint) => {
      if (!draft) return;
      updateDraft((prev) => ({
        ...prev,
        endPoint: point,
        updatedAt: new Date().toISOString(),
      }));
    },
    [draft, updateDraft],
  );

  const setEndPointMode = useCallback(
    (mode: EndPointMode) => {
      if (!draft) return;
      updateDraft((prev) => ({
        ...prev,
        endPointMode: mode,
        endPoint: mode === "same_as_start" ? null : prev.endPoint,
        updatedAt: new Date().toISOString(),
      }));
    },
    [draft, updateDraft],
  );

  const goToStep = useCallback(
    (step: RoutePlanDraftStep) => {
      if (!draft) return;
      updateDraft((prev) => ({
        ...prev,
        currentStep: step,
        updatedAt: new Date().toISOString(),
      }));
    },
    [draft, updateDraft],
  );

  const startNewDraft = useCallback(() => {
    const fresh = createFreshDraft();
    setDraft(fresh);
    setError(null);
    setVersionMismatch(false);

    // Persist immediately
    try {
      const result = readGuestEnvelope();
      const envelope = { ...result.envelope, activeRouteDraft: fresh };
      writeGuestEnvelope(envelope);
    } catch (err) {
      if (err instanceof GuestStorageError) {
        setError(err.message);
      }
    }
  }, []);

  const persist = useCallback(() => {
    if (!draft) return;
    try {
      const result = readGuestEnvelope();
      const envelope = { ...result.envelope, activeRouteDraft: draft };
      writeGuestEnvelope(envelope);
    } catch (err) {
      if (err instanceof GuestStorageError) {
        setError(err.message);
      }
    }
  }, [draft]);

  const clearDraft = useCallback(() => {
    setDraft(null);
    try {
      const result = readGuestEnvelope();
      const envelope = { ...result.envelope, activeRouteDraft: null };
      writeGuestEnvelope(envelope);
    } catch (err) {
      if (err instanceof GuestStorageError) {
        setError(err.message);
      }
    }
  }, []);

  return {
    draft,
    loading,
    error,
    versionMismatch,
    setStartPoint,
    setSelectedCustomerIds,
    setEndPoint,
    setEndPointMode,
    goToStep,
    startNewDraft,
    persist,
    clearDraft,
  };
}
