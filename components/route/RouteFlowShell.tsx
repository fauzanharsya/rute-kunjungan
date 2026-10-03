"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import type { TopAppBarProps } from "@/components/layout/TopAppBar";
import { TopAppBarSurface } from "@/components/layout/TopAppBarSurface";
import {
  getShellWidthClass,
  type ShellWidth,
} from "@/components/layout/shell-width";
import { StepProgress, type RouteStepperProps } from "@/components/route/StepProgress";

export interface RouteFlowShellProps {
  title: string;
  onBack?: TopAppBarProps["onBack"];
  backHref?: TopAppBarProps["backHref"];
  rightAction?: React.ReactNode;
  currentStep?: 1 | 2 | 3 | 4 | 5;
  stepper?: RouteStepperProps;
  width?: ShellWidth;
  fullWidth?: boolean;
  className?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export interface RouteFlowHeaderProps {
  title: string;
  onBack?: TopAppBarProps["onBack"];
  backHref?: TopAppBarProps["backHref"];
  rightAction?: React.ReactNode;
  width?: ShellWidth;
}

export function RouteFlowHeader({
  title,
  onBack,
  backHref,
  rightAction,
  width = "standard",
}: RouteFlowHeaderProps) {
  return (
    <TopAppBarSurface
      title={title}
      onBack={onBack}
      backHref={backHref}
      rightAction={rightAction}
      width={width}
    />
  );
}

export function RouteFlowShell({
  title,
  onBack,
  backHref,
  rightAction,
  currentStep,
  stepper,
  width = "standard",
  fullWidth = false,
  className,
  footer,
  children,
}: RouteFlowShellProps) {
  const shellWidth = getShellWidthClass(width);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div className="contents" inert={stepper?.disabled || undefined}>
        <RouteFlowHeader
          title={title}
          onBack={onBack}
          backHref={backHref}
          rightAction={rightAction}
          width={width}
        />
      </div>
      {currentStep ? (
        <div className="w-full bg-background">
          <div className={cn("mx-auto w-full", shellWidth)}>
            <StepProgress currentStep={currentStep} {...stepper} />
          </div>
        </div>
      ) : null}
      <main className="flex flex-1 flex-col bg-background">
        <div
          className={cn(
            "mx-auto flex w-full flex-1 flex-col",
            fullWidth ? "max-w-none" : cn(shellWidth, "px-5"),
            className,
          )}
        >
          {children}
        </div>
      </main>
      {footer}
    </div>
  );
}
