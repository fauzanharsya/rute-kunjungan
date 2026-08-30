"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MailCheck,
  Send,
} from "lucide-react";

import {
  AuthFormBody,
  AuthFormContent,
  AuthFormField,
  AuthFormShell,
  AuthPasswordToggle,
  AuthStatePanel,
  authInputClassName,
  authPasswordInputClassName,
  authPrimaryButtonClassName,
  getAuthFieldErrorId,
} from "@/components/forms/AuthFormShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  completePasswordRecovery,
  getCurrentUser,
  requestPasswordReset,
} from "@/lib/auth/client";
import {
  PASSWORD_RECOVERY_MIN_LENGTH,
  PASSWORD_RECOVERY_REQUEST_ACCEPTED_MESSAGE,
  type PasswordRecoveryErrorCode,
} from "@/lib/auth/password-recovery";

const requestFailureMessage =
  "Permintaan pemulihan belum dapat diproses. Silakan coba lagi.";
const updateFailureMessage =
  "Kata sandi belum dapat diperbarui. Silakan coba lagi.";
const invalidRecoveryMessage =
  "Link reset password tidak valid atau sudah kedaluwarsa. Silakan minta tautan baru.";

interface ForgotPasswordFormProps {
  invalidLink?: boolean;
}

export function ForgotPasswordForm({
  invalidLink = false,
}: ForgotPasswordFormProps) {
  const [email, setEmail] = React.useState("");
  const [emailError, setEmailError] = React.useState<string | undefined>();
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setEmailError(undefined);
    setFormError(null);

    try {
      const result = await requestPasswordReset(email);
      if (!result.ok) {
        if (
          result.error.code === "EMAIL_REQUIRED" ||
          result.error.code === "EMAIL_INVALID"
        ) {
          setEmailError(result.error.message);
        } else {
          setFormError(requestFailureMessage);
        }
        return;
      }
      setSubmitted(true);
    } catch {
      setFormError(requestFailureMessage);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFormShell
      title="Lupa Kata Sandi"
      description="Masukkan email akun Anda untuk menerima tautan reset kata sandi."
      showBack
      backHref="/login"
    >
      {submitted ? (
        <AuthFormContent>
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
            <p>{PASSWORD_RECOVERY_REQUEST_ACCEPTED_MESSAGE}</p>
          </AuthStatePanel>
        </AuthFormContent>
      ) : (
        <AuthFormBody onSubmit={handleSubmit} noValidate>
          {invalidLink ? (
            <div
              role="alert"
              aria-live="assertive"
              className="mb-5 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
            >
              {invalidRecoveryMessage}
            </div>
          ) : null}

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
            <AuthFormField
              htmlFor="recovery-email"
              label="Email"
              error={emailError}
              icon={<Mail className="h-4 w-4" aria-hidden />}
            >
              <Input
                id="recovery-email"
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="contoh@email.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (emailError) setEmailError(undefined);
                }}
                disabled={submitting}
                aria-invalid={Boolean(emailError)}
                aria-describedby={
                  emailError
                    ? getAuthFieldErrorId("recovery-email")
                    : undefined
                }
                className={authInputClassName}
              />
            </AuthFormField>

            <Button
              type="submit"
              disabled={submitting}
              className={authPrimaryButtonClassName}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Send className="h-4 w-4" aria-hidden />
              )}
              {submitting ? "Mengirim Tautan..." : "Kirim Tautan Reset"}
            </Button>
          </div>
        </AuthFormBody>
      )}
    </AuthFormShell>
  );
}

type RecoverySessionState = "checking" | "valid" | "invalid";

interface ResetSuccessState {
  signOutIncomplete: boolean;
}

export function ResetPasswordForm() {
  const [sessionState, setSessionState] =
    React.useState<RecoverySessionState>("checking");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [passwordError, setPasswordError] = React.useState<string | undefined>();
  const [confirmPasswordError, setConfirmPasswordError] = React.useState<
    string | undefined
  >();
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [success, setSuccess] = React.useState<ResetSuccessState | null>(null);

  React.useEffect(() => {
    let active = true;

    void getCurrentUser()
      .then((user) => {
        if (active) setSessionState(user ? "valid" : "invalid");
      })
      .catch(() => {
        if (active) setSessionState("invalid");
      });

    return () => {
      active = false;
    };
  }, []);

  const applyValidationError = (
    code: PasswordRecoveryErrorCode,
    message: string,
  ) => {
    if (code === "PASSWORD_REQUIRED" || code === "PASSWORD_TOO_SHORT") {
      setPasswordError(message);
      return;
    }
    if (
      code === "PASSWORD_CONFIRMATION_REQUIRED" ||
      code === "PASSWORD_CONFIRMATION_MISMATCH"
    ) {
      setConfirmPasswordError(message);
      return;
    }
    setFormError(updateFailureMessage);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || sessionState !== "valid") return;

    setSubmitting(true);
    setPasswordError(undefined);
    setConfirmPasswordError(undefined);
    setFormError(null);

    try {
      const result = await completePasswordRecovery({
        password,
        confirmPassword,
      });

      if (result.ok) {
        setSuccess({ signOutIncomplete: false });
        return;
      }
      if (result.passwordUpdated) {
        setSuccess({ signOutIncomplete: true });
        return;
      }
      applyValidationError(result.error.code, result.error.message);
    } catch {
      setFormError(updateFailureMessage);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFormShell
      title="Buat Kata Sandi Baru"
      description="Gunakan kata sandi baru yang aman untuk akun Anda."
      showBack
      backHref="/login"
    >
      {sessionState === "checking" ? (
        <AuthFormContent>
          <AuthStatePanel
            icon={<Loader2 className="h-7 w-7 animate-spin" aria-hidden />}
            title="Memeriksa Link Reset"
          >
            <p>Mohon tunggu sebentar.</p>
          </AuthStatePanel>
        </AuthFormContent>
      ) : sessionState === "invalid" ? (
        <AuthFormContent>
          <AuthStatePanel
            role="alert"
            icon={<AlertTriangle className="h-7 w-7" aria-hidden />}
            title="Link Reset Tidak Valid"
            action={
              <Button
                asChild
                className="mt-6 h-12 rounded-full px-6"
              >
                <Link href="/forgot-password">Minta Tautan Baru</Link>
              </Button>
            }
          >
            <p>{invalidRecoveryMessage}</p>
          </AuthStatePanel>
        </AuthFormContent>
      ) : success ? (
        <AuthFormContent>
          <AuthStatePanel
            icon={<CheckCircle2 className="h-7 w-7" aria-hidden />}
            title="Kata Sandi Berhasil Diubah"
            action={
              <Button
                asChild
                className="mt-6 h-12 rounded-full px-6"
              >
                <Link href="/login">Masuk dengan Kata Sandi Baru</Link>
              </Button>
            }
          >
            <p>
              {success.signOutIncomplete
                ? "Kata sandi baru sudah tersimpan, tetapi sesi Anda mungkin masih aktif. Tutup tab ini setelah selesai, lalu masuk kembali dengan kata sandi baru."
                : "Kata sandi baru sudah tersimpan. Silakan masuk kembali untuk melanjutkan."}
            </p>
          </AuthStatePanel>
        </AuthFormContent>
      ) : (
        <AuthFormBody onSubmit={handleSubmit} noValidate>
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
            <AuthFormField
              htmlFor="recovery-password"
              label="Kata Sandi Baru"
              error={passwordError}
              icon={<Lock className="h-4 w-4" aria-hidden />}
            >
              <Input
                id="recovery-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder={`Minimal ${PASSWORD_RECOVERY_MIN_LENGTH} karakter`}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (passwordError) setPasswordError(undefined);
                }}
                disabled={submitting}
                aria-invalid={Boolean(passwordError)}
                aria-describedby={
                  passwordError
                    ? getAuthFieldErrorId("recovery-password")
                    : undefined
                }
                className={authPasswordInputClassName}
              />
              <AuthPasswordToggle
                shown={showPassword}
                onToggle={() => setShowPassword((shown) => !shown)}
                disabled={submitting}
                controls="recovery-password"
                label="kata sandi baru"
              />
            </AuthFormField>

            <AuthFormField
              htmlFor="recovery-confirm-password"
              label="Konfirmasi Kata Sandi Baru"
              error={confirmPasswordError}
              icon={<KeyRound className="h-4 w-4" aria-hidden />}
            >
              <Input
                id="recovery-confirm-password"
                name="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Ulangi kata sandi baru"
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  if (confirmPasswordError) setConfirmPasswordError(undefined);
                }}
                disabled={submitting}
                aria-invalid={Boolean(confirmPasswordError)}
                aria-describedby={
                  confirmPasswordError
                    ? getAuthFieldErrorId("recovery-confirm-password")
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
                controls="recovery-confirm-password"
                label="konfirmasi kata sandi baru"
              />
            </AuthFormField>

            <Button
              type="submit"
              disabled={submitting}
              className={authPrimaryButtonClassName}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <CheckCircle2 className="h-4 w-4" aria-hidden />
              )}
              {submitting ? "Menyimpan..." : "Simpan Kata Sandi"}
            </Button>
          </div>
        </AuthFormBody>
      )}
    </AuthFormShell>
  );
}
