"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

export interface StepProgressProps {
  currentStep: 1 | 2 | 3 | 4 | 5;
  enabledSteps?: readonly number[];
  onStepSelect?: (step: number) => void;
  disabled?: boolean;
  className?: string;
}

export type RouteStepperProps = Pick<
  StepProgressProps,
  "enabledSteps" | "onStepSelect" | "disabled"
>;

const STEP_LABELS = ["Titik Awal", "Pelanggan", "Titik Akhir", "Konfirmasi", "Hasil"];

export function StepProgress({
  currentStep,
  enabledSteps = [],
  onStepSelect,
  disabled = false,
  className,
}: StepProgressProps) {
  return (
    <div
      className={cn("px-5 py-3", className)}
      aria-label={`Langkah ${currentStep} dari 5`}
    >
      <div className="flex items-center px-[calc(10%-0.875rem)]">
        {STEP_LABELS.map((label, index) => {
          const stepNumber = (index + 1) as 1 | 2 | 3 | 4 | 5;
          const isActive = stepNumber === currentStep;
          const isEnabled = !disabled && currentStep !== 5 && stepNumber !== 5 &&
            enabledSteps.includes(stepNumber) && Boolean(onStepSelect);

          return (
            <React.Fragment key={label}>
              {index > 0 ? (
                <div
                  className={cn(
                    "h-0.5 flex-1",
                    stepNumber <= currentStep ? "bg-primary" : "bg-border",
                  )}
                  aria-hidden
                />
              ) : null}
              <button
                type="button"
                disabled={!isEnabled}
                aria-disabled={!isEnabled}
                aria-current={isActive ? "step" : undefined}
                aria-label={`Langkah ${stepNumber}: ${label}`}
                onClick={() => {
                  if (isEnabled) onStepSelect?.(stepNumber);
                }}
                className={cn(
                  "relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  stepNumber <= currentStep ? "bg-primary text-primary-foreground" : "border border-border bg-card text-muted-foreground",
                  isEnabled && "cursor-pointer hover:ring-2 hover:ring-primary/20",
                )}
              >
                {stepNumber}
              </button>
            </React.Fragment>
          );
        })}
      </div>
      <div className="mt-1 grid grid-cols-5">
        {STEP_LABELS.map((label, index) => (
          <span
            key={label}
            className={cn(
              "min-w-0 text-center text-[10px] font-medium leading-none",
              index + 1 === currentStep ? "text-primary" : "text-muted-foreground",
            )}
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
