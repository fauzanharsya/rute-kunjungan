import { isRouteDraftTerminal, type EditableRouteStep } from "@/lib/routes/step-navigation";
import type { RoutePlanDraft } from "@/types/domain";

export interface ResumableRouteDraft {
  step: EditableRouteStep;
  stepNumber: 1 | 2 | 3 | 4;
  customerCount: number;
}

const STEP_NUMBERS: Record<EditableRouteStep, 1 | 2 | 3 | 4> = { start: 1, customers: 2, end: 3, confirm: 4 };

export function getResumableRouteDraft(draft: RoutePlanDraft | null): ResumableRouteDraft | null {
  if (!draft || draft.currentStep === "result" || isRouteDraftTerminal(draft)) return null;
  if (!draft.startPoint && draft.selectedCustomerIds.length === 0) return null;
  return { step: draft.currentStep, stepNumber: STEP_NUMBERS[draft.currentStep], customerCount: draft.selectedCustomerIds.length };
}
