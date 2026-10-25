"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import { useRouteDraft } from "@/hooks/use-route-draft";
import { useCustomers } from "@/hooks/use-customers";
import { useVehicleFuelSettings } from "@/hooks/use-vehicle-fuel-settings";
import { resolveOptimizeConsumerIdentity } from "@/lib/routes/optimize-consumer";
import { validateVehicleFuelSettings } from "@/lib/validation/domain";
import { getEnabledRouteSteps, getRouteStepAccess, type EditableRouteStep, type RouteStepContext } from "@/lib/routes/step-navigation";
import type { RouteStepperProps } from "@/components/route/StepProgress";
import {
  clearRouteEditSession,
  createRouteEditSession,
  getActiveRouteEditSession,
  hasRouteDraftInputChanges,
  readRouteEditSession,
  writeRouteEditSession,
  type RouteEditSession,
  type RouteEditStep,
} from "@/lib/routes/edit-session";

export const ROUTE_STEP_PATHS = {
  start: "/rute/titik-awal",
  customers: "/rute/pelanggan",
  end: "/rute/titik-akhir",
  confirm: "/rute/konfirmasi",
} as const;

const EDITABLE_STEPS: readonly EditableRouteStep[] = ["start", "customers", "end", "confirm"];

export function useRouteStepNavigation(target: EditableRouteStep | null, busy = false, busyRef?: { current: boolean }) {
  const router = useRouter();
  const routeDraft = useRouteDraft();
  const customerData = useCustomers();
  const settingsData = useVehicleFuelSettings();
  const auth = useAuthSession();
  const identity = resolveOptimizeConsumerIdentity({ status: auth.status, userId: auth.user?.id ?? null, profileId: auth.profile?.id ?? null });
  const context = useMemo<RouteStepContext>(() => ({
    identityReady: identity.mode !== "unavailable",
    customersReady: customerData.ready && !customerData.loading && !customerData.error,
    validCustomerIds: customerData.customers.map((customer) => customer.id),
    settingsReady: !settingsData.loading && !settingsData.error && settingsData.settings !== null,
    settingsValid: validateVehicleFuelSettings(settingsData.settings).valid,
    busy,
  }), [identity.mode, customerData.ready, customerData.loading, customerData.error, customerData.customers, settingsData.loading, settingsData.error, settingsData.settings, busy]);
  const { draft, loading, visitStep, advanceToStep } = routeDraft;
  const access = getRouteStepAccess(draft, target ?? "start", { ...context, busy: false });
  const entryRef = useRef<string | null>(null);
  const navigationRef = useRef(false);
  const [navigationPending, setNavigationPending] = useState(false);
  const [storedEditSession] = useState<RouteEditSession | null>(() => typeof window === "undefined" ? null : readRouteEditSession(window.sessionStorage));
  const editStep: RouteEditStep | null = target === "start" || target === "customers" || target === "end" ? target : null;
  const editSession = editStep ? getActiveRouteEditSession(storedEditSession, draft, editStep) : null;
  const editing = editSession !== null;
  const hasEditChanges = editSession !== null && draft !== null && hasRouteDraftInputChanges(draft, editSession);

  useEffect(() => {
    if (!target || loading || busy || busyRef?.current || navigationPending || !context.identityReady || routeDraft.error) return;
    if (!draft) {
      router.replace("/beranda");
      return;
    }
    if (access.status === "pending") return;
    if (access.status === "blocked") {
      router.replace(draft.currentStep === "result" || draft.maxReachedStep === 5 ? "/beranda" : ROUTE_STEP_PATHS[access.fallbackStep]);
      return;
    }
    if (editing) return;
    const entry = `${draft.id}:${target}`;
    if (entryRef.current !== entry || draft.currentStep !== target) {
      if (visitStep(target, context)) entryRef.current = entry;
    }
  }, [loading, busy, busyRef, navigationPending, context, routeDraft.error, draft, access.status, access.fallbackStep, router, target, visitStep, editing]);

  const navigate = useCallback((next: EditableRouteStep, forward = false) => {
    if (busy || busyRef?.current || navigationRef.current || loading) return false;
    const success = forward ? advanceToStep(next, context) : visitStep(next, context);
    if (!success) return false;
    if (next !== target) {
      navigationRef.current = true;
      setNavigationPending(true);
      router.push(ROUTE_STEP_PATHS[next]);
    }
    return true;
  }, [busy, busyRef, loading, advanceToStep, visitStep, context, router, target]);

  const onStepSelect = useCallback((step: number) => {
    const next = EDITABLE_STEPS[step - 1];
    if (next) navigate(next);
  }, [navigate]);
  const beginEdit = useCallback((step: RouteEditStep) => {
    if (busy || busyRef?.current || navigationRef.current || loading || !draft) return false;
    if (!writeRouteEditSession(window.sessionStorage, createRouteEditSession(draft, step))) return navigate(step);
    navigationRef.current = true;
    setNavigationPending(true);
    router.push(ROUTE_STEP_PATHS[step]);
    return true;
  }, [busy, busyRef, loading, draft, navigate, router]);

  const saveEdit = useCallback(() => {
    if (!navigate("confirm")) return false;
    clearRouteEditSession(window.sessionStorage);
    return true;
  }, [navigate]);

  const cancelEdit = useCallback(() => {
    if (!editSession || navigationRef.current) return false;
    routeDraft.restoreInputs(editSession.snapshot);
    if (!navigate("confirm")) return false;
    clearRouteEditSession(window.sessionStorage);
    return true;
  }, [editSession, navigate, routeDraft]);

  const stepper: RouteStepperProps = {
    enabledSteps: loading || editing ? [] : getEnabledRouteSteps(draft, context),
    onStepSelect,
    disabled: busy || loading || navigationPending,
  };

  return { routeDraft, customerData, settingsData, auth, identity, context, access, stepper, navigate, router, editing, hasEditChanges, beginEdit, saveEdit, cancelEdit };
}
