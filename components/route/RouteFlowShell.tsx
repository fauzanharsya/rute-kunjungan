"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { TopAppBar, type TopAppBarProps } from "@/components/layout/TopAppBar";
import { StepProgress } from "@/components/route/StepProgress";

export interface RouteFlowShellProps {
  title: string;
  onBack?: TopAppBarProps["onBack"];
  backHref?: TopAppBarProps["backHref"];
  rightAction?: React.ReactNode;
  currentStep?: 1 | 2 | 3 | 4 | 5;
  contentWidth?: string;
  fullWidth?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function RouteFlowShell({
  title,
  onBack,
  backHref,
  rightAction,
  currentStep,
  contentWidth = "max-w-2xl",
  fullWidth = false,
  className,
  children,
}: RouteFlowShellProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div className={cn("mx-auto flex w-full flex-1 flex-col", contentWidth)}>
        <TopAppBar
          title={title}
          onBack={onBack}
          backHref={backHref}
          rightAction={rightAction}
        />
        {currentStep ? <StepProgress currentStep={currentStep} /> : null}
        <main
          className={cn(
            "flex flex-1 flex-col",
            fullWidth ? "" : "px-5",
            className,
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
