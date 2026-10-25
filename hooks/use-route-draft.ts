"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import type { RoutePlanDraft, RoutePlanDraftStep, LocationPoint, EndPointMode } from "@/types/domain";
import type { RouteDraftInputs } from "@/lib/routes/edit-session";
import { readGuestEnvelope, writeGuestEnvelope, type GuestEnvelopeResult } from "@/lib/guest/store";
import { GUEST_STORAGE_KEY, type GuestEnvelope } from "@/lib/guest/types";
import { isValidLocationPoint, selectStartPoint } from "@/lib/routes/location-selection";
import {
  advanceRouteDraftStep,
  getRouteDraftInputKey,
  isRouteDraftTerminal,
  markRouteDraftResultReady,
  normalizeRouteDraft,
  visitRouteDraftStep,
  type EditableRouteStep,
  type NormalizedRoutePlanDraft,
  type RouteStepContext,
} from "@/lib/routes/step-navigation";

export function createFreshDraft(): NormalizedRoutePlanDraft {
  return {
    id: `draft_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`,
    currentStep: "start",
    maxReachedStep: 1,
    startPoint: null,
    selectedCustomerIds: [],
    endPoint: null,
    endPointMode: "same_as_start",
    updatedAt: new Date().toISOString(),
  };
}

export interface UseRouteDraftReturn {
  draft: RoutePlanDraft | null;
  loading: boolean;
  error: string | null;
  versionMismatch: boolean;
  setStartPoint: (point: LocationPoint) => void;
  setSelectedCustomerIds: (ids: string[]) => void;
  setEndPoint: (point: LocationPoint) => void;
  setEndPointMode: (mode: EndPointMode) => void;
  restoreInputs: (inputs: RouteDraftInputs) => boolean;
  goToStep: (step: RoutePlanDraftStep) => void;
  startNewDraft: () => void;
  persist: () => void;
  clearDraft: () => boolean;
  visitStep: (target: EditableRouteStep, context: RouteStepContext) => boolean;
  advanceToStep: (target: EditableRouteStep, context: RouteStepContext) => boolean;
  markResultReady: (expectedInputKey: string) => boolean;
}

export interface RouteDraftBinding {
  draft: NormalizedRoutePlanDraft | null;
  guestId: string | null;
  guestCreatedAt: string | null;
  versionMismatch: boolean;
}

export interface RouteDraftPersistence {
  read: () => GuestEnvelopeResult;
  write: (envelope: GuestEnvelope) => void;
}

const persistence: RouteDraftPersistence = { read: readGuestEnvelope, write: writeGuestEnvelope };

function readBinding(result: GuestEnvelopeResult): RouteDraftBinding {
  if (result.isNew) return { draft: null, guestId: null, guestCreatedAt: null, versionMismatch: false };
  const envelope = result.envelope;
  if (typeof envelope.guestId !== "string" || !envelope.guestId || typeof envelope.createdAt !== "string" || !envelope.createdAt) throw new Error("Identitas penyimpanan rencana tidak valid.");
  let draft: NormalizedRoutePlanDraft | null = null;
  if (!result.versionMismatch && envelope.activeRouteDraft != null) {
    const candidate = envelope.activeRouteDraft;
    if (typeof candidate !== "object" || Array.isArray(candidate) || typeof candidate.id !== "string" || !candidate.id || !Array.isArray(candidate.selectedCustomerIds) || !candidate.selectedCustomerIds.every((id) => typeof id === "string")) throw new Error("Data rencana tidak valid.");
    draft = normalizeRouteDraft(candidate);
  }
  return { draft, guestId: envelope.guestId, guestCreatedAt: envelope.createdAt, versionMismatch: !!result.versionMismatch };
}

function matchesSession(expected: RouteDraftBinding, current: RouteDraftBinding): boolean {
  return !expected.versionMismatch && !current.versionMismatch && expected.guestId === current.guestId && expected.guestCreatedAt === current.guestCreatedAt;
}

function matchesBinding(expected: RouteDraftBinding, current: RouteDraftBinding): boolean {
  return matchesSession(expected, current) && (expected.draft === null ? current.draft === null : current.draft !== null && getRouteDraftInputKey(expected.draft) === getRouteDraftInputKey(current.draft));
}

export function commitRouteDraftChange(
  expected: RouteDraftBinding,
  change: (current: NormalizedRoutePlanDraft) => RoutePlanDraft | null | undefined,
  io: RouteDraftPersistence = persistence,
): { status: "written" | "stale" | "blocked"; binding: RouteDraftBinding } {
  const read = io.read();
  const current = readBinding(read);
  if (!matchesBinding(expected, current)) return { status: "stale", binding: current };
  if (!current.draft) return { status: "blocked", binding: current };
  const updated = change(current.draft);
  if (updated === undefined) return { status: "blocked", binding: current };
  if (updated !== null && (isRouteDraftTerminal(current.draft) || updated.id !== current.draft.id)) return { status: "blocked", binding: current };
  const normalized = updated === null ? null : normalizeRouteDraft(updated);
  const next = normalized === null ? null : { ...normalized, maxReachedStep: Math.max(current.draft.maxReachedStep, normalized.maxReachedStep) as NormalizedRoutePlanDraft["maxReachedStep"] };
  io.write({ ...read.envelope, activeRouteDraft: next });
  const persisted = readBinding(io.read());
  const nextBinding = { ...current, draft: next };
  if (!matchesBinding(nextBinding, persisted) || persisted.draft?.currentStep !== next?.currentStep || persisted.draft?.maxReachedStep !== next?.maxReachedStep) return { status: "stale", binding: persisted };
  return { status: "written", binding: persisted };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Gagal menyimpan rencana rute.";
}

export function useRouteDraft(): UseRouteDraftReturn {
  const [state, setState] = useState<RouteDraftBinding & { epoch: object }>({ draft: null, guestId: null, guestCreatedAt: null, versionMismatch: false, epoch: {} });
  const stateRef = useRef(state);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const publish = useCallback((binding: RouteDraftBinding, replaceEpoch = false) => {
    const previous = stateRef.current;
    const same = !replaceEpoch && previous.guestId === binding.guestId && previous.guestCreatedAt === binding.guestCreatedAt && previous.draft?.id === binding.draft?.id;
    const next = { ...binding, epoch: same ? previous.epoch : {} };
    stateRef.current = next;
    setState(next);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    const epoch = stateRef.current.epoch;
    queueMicrotask(() => {
      if (!active || stateRef.current.epoch !== epoch) return;
      try {
        publish(readBinding(persistence.read()), true);
      } catch (failure) {
        setError(errorMessage(failure));
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, [publish]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== GUEST_STORAGE_KEY && event.key !== null) return;
      try {
        publish(readBinding(persistence.read()), true);
        setError(null);
      } catch (failure) {
        publish({ draft: null, guestId: null, guestCreatedAt: null, versionMismatch: false }, true);
        setError(errorMessage(failure));
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [publish]);

  const epoch = state.epoch;
  const updateDraft = useCallback((change: (current: NormalizedRoutePlanDraft) => RoutePlanDraft | null | undefined): boolean => {
    if (stateRef.current.epoch !== epoch) return false;
    try {
      const result = commitRouteDraftChange(stateRef.current, change);
      if (result.status !== "blocked") publish(result.binding, result.status === "stale");
      else if (result.binding.draft?.currentStep !== stateRef.current.draft?.currentStep || result.binding.draft?.maxReachedStep !== stateRef.current.draft?.maxReachedStep) publish(result.binding, true);
      if (result.status === "written") setError(null);
      return result.status === "written";
    } catch (failure) {
      setError(errorMessage(failure));
      return false;
    }
  }, [epoch, publish]);

  const setStartPoint = useCallback((point: LocationPoint): void => {
    updateDraft((current) => isRouteDraftTerminal(current) || !isValidLocationPoint(point) ? undefined : selectStartPoint(current, point, new Date().toISOString()));
  }, [updateDraft]);

  const setSelectedCustomerIds = useCallback((ids: string[]): void => {
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string")) return;
    updateDraft((current) => isRouteDraftTerminal(current) ? undefined : { ...current, selectedCustomerIds: [...ids], updatedAt: new Date().toISOString() });
  }, [updateDraft]);

  const setEndPoint = useCallback((point: LocationPoint): void => {
    updateDraft((current) => isRouteDraftTerminal(current) || !isValidLocationPoint(point) ? undefined : { ...current, endPoint: point, updatedAt: new Date().toISOString() });
  }, [updateDraft]);

  const setEndPointMode = useCallback((mode: EndPointMode): void => {
    updateDraft((current) => isRouteDraftTerminal(current) || (mode !== "same_as_start" && mode !== "different_location") ? undefined : { ...current, endPointMode: mode, endPoint: mode === "same_as_start" ? null : current.endPoint, updatedAt: new Date().toISOString() });
  }, [updateDraft]);

  const restoreInputs = useCallback((inputs: RouteDraftInputs): boolean => {
    return updateDraft((current) => isRouteDraftTerminal(current) ? undefined : {
      ...current,
      startPoint: inputs.startPoint,
      selectedCustomerIds: [...inputs.selectedCustomerIds],
      endPoint: inputs.endPoint,
      endPointMode: inputs.endPointMode,
      updatedAt: new Date().toISOString(),
    });
  }, [updateDraft]);

  const visitStep = useCallback((target: EditableRouteStep, context: RouteStepContext): boolean => {
    return updateDraft((current) => visitRouteDraftStep(current, target, context, new Date().toISOString()) ?? undefined);
  }, [updateDraft]);

  const advanceToStep = useCallback((target: EditableRouteStep, context: RouteStepContext): boolean => {
    return updateDraft((current) => advanceRouteDraftStep(current, target, context, new Date().toISOString()) ?? undefined);
  }, [updateDraft]);

  const markResultReady = useCallback((expectedInputKey: string): boolean => {
    return updateDraft((current) => markRouteDraftResultReady(current, expectedInputKey, new Date().toISOString()) ?? undefined);
  }, [updateDraft]);

  const goToStep = useCallback((step: RoutePlanDraftStep): void => {
    if (step !== "start" && step !== "customers") return;
    visitStep(step, { identityReady: true, customersReady: false, validCustomerIds: [], settingsReady: false, settingsValid: false });
  }, [visitStep]);

  const startNewDraft = useCallback((): void => {
    if (stateRef.current.epoch !== epoch) return;
    try {
      const read = persistence.read();
      const current = readBinding(read);
      if (!matchesBinding(stateRef.current, current)) {
        publish(current, true);
        setError("Rencana telah berubah. Muat ulang halaman untuk membuat rencana baru.");
        return;
      }
      const fresh = createFreshDraft();
      persistence.write({ ...read.envelope, activeRouteDraft: fresh });
      const saved = readBinding(persistence.read());
      publish(saved, true);
      if (saved.guestId !== read.envelope.guestId || saved.guestCreatedAt !== read.envelope.createdAt || saved.draft?.id !== fresh.id || getRouteDraftInputKey(saved.draft) !== getRouteDraftInputKey(fresh) || saved.draft.currentStep !== "start" || saved.draft.maxReachedStep !== 1) throw new Error("Rencana baru belum dapat disimpan.");
      setError(null);
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }, [epoch, publish]);

  const persist = useCallback((): void => {
    updateDraft((current) => isRouteDraftTerminal(current) ? undefined : current);
  }, [updateDraft]);

  const clearDraft = useCallback((): boolean => {
    const expected = stateRef.current;
    if (loading || expected.epoch !== epoch || expected.guestId === null || expected.guestCreatedAt === null) return false;
    try {
      const current = readBinding(persistence.read());
      if (!matchesSession(expected, current)) {
        publish(current, true);
        setError("Identitas penyimpanan rencana telah berubah. Rencana tidak dihapus.");
        return false;
      }
      if (current.draft === null) {
        publish(current, expected.draft !== null);
        setError(null);
        return true;
      }
      const result = commitRouteDraftChange(expected, () => null);
      publish(result.binding, result.status !== "written");
      if (result.status !== "written") {
        setError("Rencana telah berubah atau belum berhasil dihapus. Rencana yang baru tidak dihapus.");
        return false;
      }
      setError(null);
      return true;
    } catch (failure) {
      setError(errorMessage(failure));
      return false;
    }
  }, [epoch, loading, publish]);

  return { draft: state.draft, loading, error, versionMismatch: state.versionMismatch, setStartPoint, setSelectedCustomerIds, setEndPoint, setEndPointMode, restoreInputs, goToStep, startNewDraft, persist, clearDraft, visitStep, advanceToStep, markResultReady };
}
