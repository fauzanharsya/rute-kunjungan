"use client";

import * as React from "react";
import { ArrowLeft, Eye, EyeOff, MapPinned } from "lucide-react";

import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const authInputClassName = "h-14 rounded-lg pl-10";
export const authPasswordInputClassName = "h-14 rounded-lg pl-10 pr-10";
export const authPrimaryButtonClassName =
  "h-14 rounded-full text-base font-semibold shadow-[0_4px_6px_rgba(0,106,53,0.2)]";

interface AuthFormShellProps {
  title: string;
  description: string;
  children: React.ReactNode;
  showBack?: boolean;
  onBack?: () => void;
  backHref?: string;
}

export function AuthFormShell({
  title,
  description,
  children,
  showBack = false,
  onBack,
  backHref,
}: AuthFormShellProps) {
  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (backHref) {
      window.location.assign(backHref);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <div className="relative flex flex-col items-center gap-2 px-5 pt-12 pb-8">
          {showBack ? (
            <button
              type="button"
              onClick={handleBack}
              aria-label="Kembali"
              className="absolute left-4 top-4 flex h-12 w-12 items-center justify-center rounded-full bg-card/80 backdrop-blur-sm shadow-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
            </button>
          ) : null}

          <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
            <MapPinned className="h-10 w-10" aria-hidden />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-primary">
            Rute Kunjungan
          </h1>

          <div className="mt-4 text-center">
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              {title}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </div>
        </div>

        {children}
      </div>
    </div>
  );
}

export function AuthFormBody({
  className,
  ...props
}: React.FormHTMLAttributes<HTMLFormElement>) {
  return (
    <form
      className={cn("flex flex-1 flex-col px-5 pb-8", className)}
      {...props}
    />
  );
}

export function AuthFormContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-1 flex-col px-5 pb-8", className)}
      {...props}
    />
  );
}

interface AuthFormFieldProps {
  htmlFor: string;
  label: string;
  error?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

export function getAuthFieldErrorId(htmlFor: string) {
  return `${htmlFor}-error`;
}

export function AuthFormField({
  htmlFor,
  label,
  error,
  icon,
  children,
}: AuthFormFieldProps) {
  return (
    <div className="space-y-2">
      <Label
        htmlFor={htmlFor}
        className="text-xs font-semibold uppercase tracking-wide text-foreground"
      >
        {label}
      </Label>
      <div className="relative">
        {icon ? (
          <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
            {icon}
          </div>
        ) : null}
        {children}
      </div>
      {error ? (
        <p
          id={getAuthFieldErrorId(htmlFor)}
          role="alert"
          className="text-xs text-destructive"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface AuthPasswordToggleProps {
  shown: boolean;
  onToggle: () => void;
  disabled?: boolean;
  controls: string;
  label?: string;
}

export function AuthPasswordToggle({
  shown,
  onToggle,
  disabled,
  controls,
  label = "kata sandi",
}: AuthPasswordToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-controls={controls}
      aria-pressed={shown}
      aria-label={shown ? `Sembunyikan ${label}` : `Tampilkan ${label}`}
      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      {shown ? (
        <EyeOff className="h-4 w-4" aria-hidden />
      ) : (
        <Eye className="h-4 w-4" aria-hidden />
      )}
    </button>
  );
}

interface AuthStatePanelProps {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  role?: "status" | "alert";
}

export function AuthStatePanel({
  icon,
  title,
  children,
  action,
  role = "status",
}: AuthStatePanelProps) {
  return (
    <div
      className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-primary/20 bg-primary/5 px-6 py-10 text-center"
      role={role}
      aria-live={role === "alert" ? "assertive" : "polite"}
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        {icon}
      </div>
      <h3 className="mt-4 text-lg font-bold text-foreground">{title}</h3>
      <div className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
        {children}
      </div>
      {action}
    </div>
  );
}
