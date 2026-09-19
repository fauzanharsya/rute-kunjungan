"use client";

import * as React from "react";
import Link from "next/link";
import {
  User,
  Mail,
  Lock,
  LogIn,
  UserPlus,
  Loader2,
  MailCheck,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  AuthFormBody,
  AuthFormField,
  AuthFormShell,
  AuthPasswordToggle,
  AuthStatePanel,
  authInputClassName,
  authPasswordInputClassName,
  authPrimaryButtonClassName,
  getAuthFieldErrorId,
} from "@/components/forms/AuthFormShell";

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
  onGoogleSignIn?: () => void | Promise<void>;
  googleSubmitting?: boolean;
}

export function AuthForm({
  mode,
  onSubmit,
  onBack,
  backHref,
  submitting = false,
  formError,
  confirmationRequired = false,
  onGoogleSignIn,
  googleSubmitting = false,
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
    if (submitting || googleSubmitting || confirmationRequired || !validate())
      return;
    await onSubmit({
      fullName: isLogin ? undefined : fullName.trim(),
      email: email.trim(),
      password,
      confirmPassword: isLogin ? undefined : confirmPassword,
    });
  };

  return (
    <AuthFormShell
      title={isLogin ? "Masuk" : "Daftar Akun Baru"}
      description={
        isLogin
          ? "Selamat datang kembali! Silakan masuk ke akun Anda."
          : "Bergabunglah untuk merencanakan rute kunjungan yang lebih efisien."
      }
      showBack={isLogin}
      onBack={onBack}
      backHref={backHref}
    >
      <AuthFormBody onSubmit={handleSubmit}>
          {confirmationRequired ? (
            <AuthStatePanel
              icon={<MailCheck className="h-7 w-7" aria-hidden />}
              title="Periksa Email Anda"
              action={
                <Button
                  asChild
                  variant="outline"
                  className="mt-6 h-12 rounded-full px-6"
                >
                  <Link href="/login">Kembali ke Masuk</Link>
                </Button>
              }
            >
              <p>
                Tautan konfirmasi telah dikirim. Konfirmasikan email Anda untuk
                mengaktifkan akun, lalu masuk kembali.
              </p>
            </AuthStatePanel>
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
              <AuthFormField
                htmlFor="auth-full-name"
                label="Nama Lengkap"
                error={errors.fullName}
                icon={<User className="h-4 w-4" aria-hidden />}
              >
                <Input
                  id="auth-full-name"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="Masukkan nama lengkap Anda"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  disabled={submitting}
                  aria-invalid={Boolean(errors.fullName)}
                  aria-describedby={
                    errors.fullName
                      ? getAuthFieldErrorId("auth-full-name")
                      : undefined
                  }
                  className={authInputClassName}
                />
              </AuthFormField>
            ) : null}

            <AuthFormField
              htmlFor="auth-email"
              label="Email"
              error={errors.email}
              icon={<Mail className="h-4 w-4" aria-hidden />}
            >
              <Input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="contoh@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={
                  errors.email ? getAuthFieldErrorId("auth-email") : undefined
                }
                className={authInputClassName}
              />
            </AuthFormField>

            <AuthFormField
              htmlFor="auth-password"
              label="Kata Sandi"
              error={errors.password}
              icon={<Lock className="h-4 w-4" aria-hidden />}
            >
              <Input
                id="auth-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={isLogin ? "current-password" : "new-password"}
                placeholder={isLogin ? "Masukkan kata sandi" : "Minimal 8 karakter"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password
                    ? getAuthFieldErrorId("auth-password")
                    : undefined
                }
                className={authPasswordInputClassName}
              />
              <AuthPasswordToggle
                shown={showPassword}
                onToggle={() => setShowPassword((shown) => !shown)}
                disabled={submitting}
                controls="auth-password"
              />
            </AuthFormField>

            {!isLogin ? (
              <AuthFormField
                htmlFor="auth-confirm-password"
                label="Konfirmasi Kata Sandi"
                error={errors.confirmPassword}
                icon={<Lock className="h-4 w-4" aria-hidden />}
              >
                <Input
                  id="auth-confirm-password"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Ulangi kata sandi"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={submitting}
                  aria-invalid={Boolean(errors.confirmPassword)}
                  aria-describedby={
                    errors.confirmPassword
                      ? getAuthFieldErrorId("auth-confirm-password")
                      : undefined
                  }
                  className={authPasswordInputClassName}
                />
                <AuthPasswordToggle
                  shown={showConfirmPassword}
                  onToggle={() =>
                    setShowConfirmPassword((shown) => !shown)
                  }
                  disabled={submitting}
                  controls="auth-confirm-password"
                />
              </AuthFormField>
            ) : null}

            {isLogin ? (
              <div className="flex justify-end">
                <Link
                  href="/forgot-password"
                  className="text-sm font-semibold text-primary hover:underline"
                >
                  Lupa password?
                </Link>
              </div>
            ) : null}

            <Button
              type="submit"
              disabled={submitting || googleSubmitting}
              className={authPrimaryButtonClassName}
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
            disabled={submitting || googleSubmitting || !onGoogleSignIn}
            aria-busy={googleSubmitting}
            aria-label={isLogin ? "Masuk dengan Google" : "Daftar dengan Google"}
            onClick={() => void onGoogleSignIn?.()}
            className="h-14 rounded-full border-primary text-base font-semibold text-primary hover:bg-primary/5"
          >
            {googleSubmitting ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
            ) : (
              <GoogleIcon className="h-5 w-5" aria-hidden />
            )}
            {googleSubmitting
              ? "Menghubungkan..."
              : isLogin
                ? "Masuk dengan Google"
                : "Daftar dengan Google"}
          </Button>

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
      </AuthFormBody>
    </AuthFormShell>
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
