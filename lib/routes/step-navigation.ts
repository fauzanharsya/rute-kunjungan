import type { RoutePlanDraft, RoutePlanDraftStep } from "@/types/domain";
import { isValidLocationPoint, resolveEffectiveEndPoint } from "@/lib/routes/location-selection";
import { MAX_OPTIMIZE_CUSTOMERS } from "@/lib/routes/optimize-contract";

export type EditableRouteStep = Exclude<RoutePlanDraftStep, "result">;

export interface RouteStepContext {
  identityReady: boolean;
  customersReady: boolean;
  validCustomerIds: readonly string[];
  settingsReady: boolean;
  settingsValid: boolean;
  busy?: boolean;
}

export type NormalizedRoutePlanDraft = RoutePlanDraft & { maxReachedStep: 1 | 2 | 3 | 4 | 5 };
export interface RouteStepAccess {
  status: "allowed" | "pending" | "blocked";
  fallbackStep: EditableRouteStep;
  reason?: string;
}

const editableSteps: readonly EditableRouteStep[] = ["start", "customers", "end", "confirm"];
const steps: readonly RoutePlanDraftStep[] = [...editableSteps, "result"];

export function normalizeRouteDraft(draft: RoutePlanDraft): NormalizedRoutePlanDraft {
  const ordinal = steps.indexOf(draft.currentStep) + 1;
  const currentStep = ordinal > 0 ? draft.currentStep : "start";
  const stored = draft.maxReachedStep;
  const maximum = typeof stored === "number" && Number.isInteger(stored) && stored >= 1 && stored <= 5 ? stored : ordinal > 0 ? ordinal : 1;
  const maxReachedStep = Math.max(maximum, ordinal > 0 ? ordinal : 1) as NormalizedRoutePlanDraft["maxReachedStep"];
  return { ...draft, currentStep, maxReachedStep };
}

export function isRouteDraftTerminal(draft: RoutePlanDraft): boolean {
  return draft.currentStep === "result" || normalizeRouteDraft(draft).maxReachedStep === 5;
}

function prerequisites(draft: RoutePlanDraft, target: EditableRouteStep, context: RouteStepContext): { status: RouteStepAccess["status"]; reason?: string } {
  const ordinal = editableSteps.indexOf(target) + 1;
  if (ordinal < 1) return { status: "blocked", reason: "Langkah hasil tidak dapat dibuka melalui navigasi." };
  if (!context.identityReady) return { status: "pending", reason: "Identitas penyimpanan belum siap." };
  if (context.busy) return { status: "pending", reason: "Proses rencana masih berlangsung." };
  if (ordinal >= 3 && !context.customersReady) return { status: "pending", reason: "Daftar pelanggan belum siap." };
  if (ordinal >= 4 && !context.settingsReady) return { status: "pending", reason: "Pengaturan kendaraan belum siap." };
  if (ordinal >= 2 && !isValidLocationPoint(draft.startPoint)) return { status: "blocked", reason: "Titik awal belum valid." };
  if (ordinal >= 3) {
    const ids = draft.selectedCustomerIds;
    const available = new Set(context.validCustomerIds);
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_OPTIMIZE_CUSTOMERS || new Set(ids).size !== ids.length || !ids.every((id) => typeof id === "string" && id.trim().length > 0 && available.has(id))) {
      return { status: "blocked", reason: "Pilihan pelanggan belum valid atau tidak lagi tersedia." };
    }
  }
  if (ordinal >= 4) {
    if ((draft.endPointMode !== "same_as_start" && draft.endPointMode !== "different_location") || !resolveEffectiveEndPoint(draft.startPoint, draft.endPoint, draft.endPointMode)) return { status: "blocked", reason: "Titik akhir belum valid." };
    if (!context.settingsValid) return { status: "blocked", reason: "Pengaturan kendaraan belum valid." };
  }
  return { status: "allowed" };
}

function fallback(draft: NormalizedRoutePlanDraft, context: RouteStepContext): EditableRouteStep {
  for (let ordinal = Math.min(draft.maxReachedStep, 4); ordinal >= 1; ordinal--) {
    const step = editableSteps[ordinal - 1]!;
    if (prerequisites(draft, step, context).status === "allowed") return step;
  }
  return "start";
}

function checkAccess(draft: RoutePlanDraft | null, target: EditableRouteStep, context: RouteStepContext, requireReached: boolean): RouteStepAccess {
  if (!editableSteps.includes(target)) return { status: "blocked", fallbackStep: "start", reason: "Langkah hasil tidak dapat dibuka melalui navigasi." };
  if (draft && isRouteDraftTerminal(draft)) return { status: "blocked", fallbackStep: "start", reason: "Rencana sudah selesai dan hanya dapat dibaca." };
  if (!context.identityReady || context.busy) {
    const current = draft ? normalizeRouteDraft(draft).currentStep : "start";
    return { status: "pending", fallbackStep: current === "result" ? "start" : current, reason: context.busy ? "Proses rencana masih berlangsung." : "Identitas penyimpanan belum siap." };
  }
  if (!draft) return { status: "blocked", fallbackStep: "start", reason: "Rencana belum tersedia." };
  const normalized = normalizeRouteDraft(draft);
  const access = prerequisites(normalized, target, context);
  if (access.status === "pending") return { ...access, fallbackStep: normalized.currentStep === "result" ? "start" : normalized.currentStep };
  const fallbackStep = fallback(normalized, context);
  if (access.status !== "allowed") return { ...access, fallbackStep };
  if (requireReached && editableSteps.indexOf(target) + 1 > normalized.maxReachedStep) return { status: "blocked", fallbackStep, reason: "Langkah ini belum dicapai." };
  return { status: "allowed", fallbackStep: target };
}

export function getRouteStepAccess(draft: RoutePlanDraft | null, target: EditableRouteStep, context: RouteStepContext): RouteStepAccess {
  return checkAccess(draft, target, context, true);
}

export function getEnabledRouteSteps(draft: RoutePlanDraft | null, context: RouteStepContext): readonly number[] {
  return editableSteps.flatMap((step, index) => getRouteStepAccess(draft, step, context).status === "allowed" ? [index + 1] : []);
}

function canonicalValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalValue);
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalValue((value as Record<string, unknown>)[key])]));
}

export function getRouteDraftInputKey(draft: RoutePlanDraft): string {
  return JSON.stringify(canonicalValue({ id: draft.id, startPoint: draft.startPoint, selectedCustomerIds: draft.selectedCustomerIds, endPoint: draft.endPoint, endPointMode: draft.endPointMode }));
}

export function visitRouteDraftStep(draft: RoutePlanDraft, target: EditableRouteStep, context: RouteStepContext, updatedAt: string): NormalizedRoutePlanDraft | null {
  if (getRouteStepAccess(draft, target, context).status !== "allowed") return null;
  return { ...normalizeRouteDraft(draft), currentStep: target, updatedAt };
}

export function advanceRouteDraftStep(draft: RoutePlanDraft, target: EditableRouteStep, context: RouteStepContext, updatedAt: string): NormalizedRoutePlanDraft | null {
  const normalized = normalizeRouteDraft(draft);
  if (editableSteps.indexOf(target) !== editableSteps.indexOf(normalized.currentStep as EditableRouteStep) + 1 || checkAccess(normalized, target, context, false).status !== "allowed") return null;
  return { ...normalized, currentStep: target, maxReachedStep: Math.max(normalized.maxReachedStep, editableSteps.indexOf(target) + 1) as NormalizedRoutePlanDraft["maxReachedStep"], updatedAt };
}

export function markRouteDraftResultReady(draft: RoutePlanDraft, expectedInputKey: string, updatedAt: string): NormalizedRoutePlanDraft | null {
  if (isRouteDraftTerminal(draft) || getRouteDraftInputKey(draft) !== expectedInputKey) return null;
  return { ...draft, currentStep: "result", maxReachedStep: 5, updatedAt };
}
