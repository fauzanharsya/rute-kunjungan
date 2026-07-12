import * as React from "react";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

export interface StepProgressProps {
  currentStep: 1 | 2 | 3 | 4 | 5;
  className?: string;
}

const STEP_LABELS = ["Titik Awal", "Pelanggan", "Titik Akhir", "Konfirmasi", "Hasil"];

export function StepProgress({ currentStep, className }: StepProgressProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between px-5 py-3",
        className,
      )}
      aria-label={`Langkah ${currentStep} dari 5`}
    >
      {STEP_LABELS.map((label, index) => {
        const stepNumber = (index + 1) as 1 | 2 | 3 | 4 | 5;
        const isComplete = stepNumber < currentStep;
        const isActive = stepNumber === currentStep;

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
            <div className="flex flex-col items-center gap-1">
              <div
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold transition-colors",
                  isComplete && "bg-primary text-primary-foreground",
                  isActive && "bg-primary text-primary-foreground ring-2 ring-primary/20",
                  !isComplete && !isActive && "border border-border bg-card text-muted-foreground",
                )}
              >
                {isComplete ? (
                  <Check className="h-4 w-4" aria-hidden />
                ) : (
                  stepNumber
                )}
              </div>
              <span
                className={cn(
                  "text-[10px] font-medium leading-none",
                  isActive ? "text-primary" : "text-muted-foreground",
                )}
              >
                {label}
              </span>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}
