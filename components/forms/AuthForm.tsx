"use client";

import * as React from "react";
import Link from "next/link";
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  LogIn,
  UserPlus,
  Loader2,
  MailCheck,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { MapPinned } from "lucide-react";

export type AuthMode = "login" | "register";

export interface AuthFormValues {
  fullName?: string;
  email: string;
  password: string;
  confirmPassword?: string;
}

export interface AuthFormProps {
  mode: AuthMode;
  onSubmit: (values: AuthFormValues) => void | Promise<void>;
  onBack?: () => void;
  backHref?: string;
  submitting?: boolean;
  formError?: string | null;
  confirmationRequired?: boolean;
}

export function AuthForm({
  mode,
  onSubmit,
  onBack,
  backHref,
  submitting = false,
  formError,
  confirmationRequired = false,
}: AuthFormProps) {
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const isLogin = mode === "login";

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!isLogin && fullName.trim().length === 0) {
      next.fullName = "Nama lengkap wajib diisi.";
    }
    if (email.trim().length === 0) {
      next.email = "Email wajib diisi.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = "Format email tidak valid.";
    }
    if (password.length === 0) {
      next.password = "Kata sandi wajib diisi.";
    } else if (!isLogin && password.length < 8) {
      next.password = "Kata sandi minimal 8 karakter.";
    }
    if (!isLogin && confirmPassword !== password) {
      next.confirmPassword = "Konfirmasi kata sandi tidak cocok.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || confirmationRequired || !validate()) return;
    await onSubmit({
      fullName: isLogin ? undefined : fullName.trim(),
      email: email.trim(),
      password,
      confirmPassword: isLogin ? undefined : confirmPassword,
    });
  };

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
          {isLogin ? (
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
            RuteKunjungan
          </h1>

          <div className="mt-4 text-center">
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              {isLogin ? "Masuk" : "Daftar Akun Baru"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {isLogin
                ? "Selamat datang kembali! Silakan masuk ke akun Anda."
                : "Bergabunglah untuk merencanakan rute kunjungan yang lebih efisien."}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col px-5 pb-8">
          {confirmationRequired ? (
            <div
              className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-primary/20 bg-primary/5 px-6 py-10 text-center"
              role="status"
              aria-live="polite"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <MailCheck className="h-7 w-7" aria-hidden />
              </div>
              <h3 className="mt-4 text-lg font-bold text-foreground">
                Periksa Email Anda
              </h3>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
                Tautan konfirmasi telah dikirim. Konfirmasikan email Anda untuk
                mengaktifkan akun, lalu masuk kembali.
              </p>
              <Button asChild variant="outline" className="mt-6 h-12 rounded-full px-6">
                <Link href="/login">Kembali ke Masuk</Link>
              </Button>
            </div>
          ) : (
            <>
              {formError ? (
                <div
                  role="alert"
                  aria-live="assertive"
                  className="mb-5 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
                >
                  {formError}
                </div>
              ) : null}
              <div className="flex flex-col gap-5">
            {!isLogin ? (
              <FormField
                htmlFor="auth-full-name"
                label="Nama Lengkap"
                error={errors.fullName}
                icon={<User className="h-4 w-4" aria-hidden />}
              >
                <Input
                  id="auth-full-name"
                  name="fullName"
                  type="text"
                  placeholder="Masukkan nama lengkap Anda"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  disabled={submitting}
                  className="h-14 rounded-lg pl-10"
                />
              </FormField>
            ) : null}

            <FormField
              htmlFor="auth-email"
              label="Email"
              error={errors.email}
              icon={<Mail className="h-4 w-4" aria-hidden />}
            >
              <Input
                id="auth-email"
                name="email"
                type="email"
                placeholder="contoh@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
                className="h-14 rounded-lg pl-10"
              />
            </FormField>

            <FormField
              htmlFor="auth-password"
              label="Kata Sandi"
              error={errors.password}
              icon={<Lock className="h-4 w-4" aria-hidden />}
            >
              <Input
                id="auth-password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder={isLogin ? "Masukkan kata sandi" : "Minimal 8 karakter"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
                className="h-14 rounded-lg pl-10 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                disabled={submitting}
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-md"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden />
                )}
              </button>
            </FormField>

            {!isLogin ? (
              <FormField
                htmlFor="auth-confirm-password"
                label="Konfirmasi Kata Sandi"
                error={errors.confirmPassword}
                icon={<Lock className="h-4 w-4" aria-hidden />}
              >
                <Input
                  id="auth-confirm-password"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Ulangi kata sandi"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={submitting}
                  className="h-14 rounded-lg pl-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((s) => !s)}
                  disabled={submitting}
                  aria-label={
                    showConfirmPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-md"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden />
                  )}
                </button>
              </FormField>
            ) : null}

            {isLogin ? (
              <div className="flex justify-end">
                <Link
                  href="/login"
                  className="text-sm font-semibold text-primary hover:underline"
                >
                  Lupa password?
                </Link>
              </div>
            ) : null}

            <Button
              type="submit"
              disabled={submitting}
              className="h-14 rounded-full text-base font-semibold shadow-[0_4px_6px_rgba(0,106,53,0.2)]"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : isLogin ? (
                <LogIn className="h-4 w-4" aria-hidden />
              ) : (
                <UserPlus className="h-4 w-4" aria-hidden />
              )}
              {submitting
                ? isLogin
                  ? "Sedang Masuk..."
                  : "Mendaftarkan..."
                : isLogin
                  ? "Masuk"
                  : "Daftar"}
            </Button>
          </div>

          {isLogin ? (
            <>
              <div className="my-6 flex items-center gap-4">
                <Separator className="flex-1" />
                <span className="text-xs font-semibold tracking-wide text-muted-foreground">
                  atau
                </span>
                <Separator className="flex-1" />
              </div>

              <Button
                type="button"
                variant="outline"
                disabled
                aria-label="Masuk dengan Google belum tersedia"
                className="h-14 rounded-full border-primary text-base font-semibold text-primary hover:bg-primary/5"
              >
                <GoogleIcon className="h-5 w-5" aria-hidden />
                Masuk dengan Google
              </Button>
            </>
          ) : null}

              <div className="mt-8 border-t border-border pt-6 text-center">
            <p className="text-sm text-muted-foreground">
              {isLogin ? "Belum punya akun? " : "Sudah punya akun? "}
              <Link
                href={isLogin ? "/register" : "/login"}
                className="font-semibold text-primary hover:underline"
              >
                {isLogin ? "Daftar Sekarang" : "Masuk"}
              </Link>
            </p>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}

interface FormFieldProps {
  htmlFor: string;
  label: string;
  error?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

function FormField({ htmlFor, label, error, icon, children }: FormFieldProps) {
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
        <p className="text-xs text-destructive">{error}</p>
      ) : null}
    </div>
  );
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}
