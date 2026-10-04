"use client";

import * as React from "react";
import { Eye, EyeOff, Loader2, Lock, Mail, Save, User } from "lucide-react";

import { ProfileAvatar } from "@/components/profile/ProfileAvatar";
import { ProfileEditActionBar } from "@/components/profile/ProfileEditActionBar";
import { getShellWidthClass } from "@/components/layout/shell-width";
import {
  validateProfileEdit,
  type ProfileEditErrors,
  type ProfileEditField,
} from "@/components/profile/profile-edit-validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import type { ProfilePasswordInput } from "@/hooks/use-profile-password";
import type { ProfileUpdateInput } from "@/hooks/use-profile-data";
import type { UserProfile } from "@/types/domain";

interface ProfileEditFormProps {
  profile: UserProfile;
  profileError: string | null;
  passwordError: string | null;
  passwordPending: boolean;
  updateProfile: (input: ProfileUpdateInput) => Promise<UserProfile>;
  changePassword: (input: ProfilePasswordInput) => Promise<void>;
  clearPasswordError: () => void;
  refreshAuth: () => Promise<void>;
  onCancel: () => void;
}

type PasswordField = "currentPassword" | "newPassword" | "confirmNewPassword";

export function ProfileEditForm({
  profile,
  profileError,
  passwordError,
  passwordPending,
  updateProfile,
  changePassword,
  clearPasswordError,
  refreshAuth,
  onCancel,
}: ProfileEditFormProps) {
  const [fullName, setFullName] = React.useState(profile.fullName);
  const [savedFullName, setSavedFullName] = React.useState(profile.fullName.trim());
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmNewPassword, setConfirmNewPassword] = React.useState("");
  const [shownPasswords, setShownPasswords] = React.useState<
    Record<PasswordField, boolean>
  >({
    currentPassword: false,
    newPassword: false,
    confirmNewPassword: false,
  });
  const [errors, setErrors] = React.useState<ProfileEditErrors>({});
  const [saving, setSaving] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const submissionInFlight = React.useRef(false);

  const passwordRequested = Boolean(
    currentPassword || newPassword || confirmNewPassword,
  );
  const nameChanged = fullName.trim() !== savedFullName;
  const noChanges = !nameChanged && !passwordRequested;
  const busy = saving || passwordPending;

  const clearFieldError = (field: ProfileEditField) => {
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setSubmitError(null);
    setSuccessMessage(null);
  };

  const clearPasswordFields = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    setShownPasswords({
      currentPassword: false,
      newPassword: false,
      confirmNewPassword: false,
    });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || noChanges || submissionInFlight.current) return;

    const validation = validateProfileEdit({
      fullName,
      currentPassword,
      newPassword,
      confirmNewPassword,
    });
    setErrors(validation.errors);
    setSubmitError(null);
    setSuccessMessage(null);
    clearPasswordError();
    if (Object.keys(validation.errors).length > 0) return;

    const shouldUpdateName = validation.normalizedFullName !== savedFullName;
    let passwordChanged = false;
    submissionInFlight.current = true;
    setSaving(true);

    try {
      if (validation.passwordRequested) {
        await changePassword({
          currentPassword,
          newPassword,
          confirmNewPassword,
        });
        passwordChanged = true;
        clearPasswordFields();
      }

      if (shouldUpdateName) {
        let updated: UserProfile;
        try {
          updated = await updateProfile({
            fullName: validation.normalizedFullName,
          });
        } catch (error) {
          if (passwordChanged) {
            setSubmitError(
              "Kata sandi berhasil diubah, tetapi nama profil belum berhasil diperbarui. Coba simpan nama kembali.",
            );
            return;
          }
          throw error;
        }

        setFullName(updated.fullName);
        setSavedFullName(updated.fullName.trim());
        try {
          await refreshAuth();
        } catch {
          setSubmitError(
            "Nama profil berhasil diperbarui, tetapi sesi belum tersinkron. Muat ulang halaman untuk melihat data terbaru di seluruh aplikasi.",
          );
          return;
        }
      }

      setSuccessMessage(
        passwordChanged && shouldUpdateName
          ? "Nama profil dan kata sandi berhasil diperbarui."
          : passwordChanged
            ? "Kata sandi berhasil diperbarui."
            : "Nama profil berhasil diperbarui.",
      );
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Perubahan profil belum dapat disimpan. Silakan coba lagi.",
      );
    } finally {
      submissionInFlight.current = false;
      setSaving(false);
    }
  };

  return (
    <form className="flex flex-1 flex-col" onSubmit={handleSubmit} noValidate>
      <div
        className={`mx-auto flex w-full ${getShellWidthClass("compact")} flex-1 flex-col px-5 pb-6`}
      >
        <div className="flex flex-col items-center py-6">
          <ProfileAvatar name={fullName || profile.fullName} size="lg" />
          <p className="mt-3 text-center text-xs text-muted-foreground">
            Foto profil belum tersedia. Avatar dibuat dari inisial nama Anda.
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <FormField
            id="fullName"
            label="Nama Lengkap"
            error={errors.fullName}
            icon={<User className="h-4 w-4" aria-hidden />}
          >
            <Input
              id="fullName"
              name="fullName"
              type="text"
              autoComplete="name"
              maxLength={120}
              value={fullName}
              onChange={(event) => {
                setFullName(event.target.value);
                clearFieldError("fullName");
              }}
              disabled={busy}
              aria-invalid={Boolean(errors.fullName)}
              aria-describedby={errors.fullName ? "fullName-error" : undefined}
              className="h-14 rounded-lg bg-card pl-10"
            />
          </FormField>

          <FormField
            id="email"
            label="Email"
            hint="Email akun tidak dapat diubah."
            icon={<Mail className="h-4 w-4" aria-hidden />}
          >
            <Input
              id="email"
              name="email"
              type="email"
              value={profile.email}
              disabled
              readOnly
              className="h-14 rounded-lg bg-muted/60 pl-10"
            />
          </FormField>
        </div>

        <Separator className="my-6" />

        <div className="flex flex-col gap-4">
          <div>
            <h2 className="text-lg font-semibold text-primary">Keamanan</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Kosongkan semua kolom kata sandi jika hanya ingin mengubah nama.
            </p>
          </div>

          <PasswordFieldControl
            id="currentPassword"
            label="Kata Sandi Saat Ini"
            placeholder="Masukkan kata sandi saat ini"
            value={currentPassword}
            shown={shownPasswords.currentPassword}
            error={errors.currentPassword}
            disabled={busy}
            onChange={(value) => {
              setCurrentPassword(value);
              clearFieldError("currentPassword");
              clearPasswordError();
            }}
            onToggle={() =>
              setShownPasswords((current) => ({
                ...current,
                currentPassword: !current.currentPassword,
              }))
            }
          />
          <PasswordFieldControl
            id="newPassword"
            label="Kata Sandi Baru"
            placeholder="Minimal 8 karakter"
            value={newPassword}
            shown={shownPasswords.newPassword}
            error={errors.newPassword}
            disabled={busy}
            onChange={(value) => {
              setNewPassword(value);
              clearFieldError("newPassword");
              clearPasswordError();
            }}
            onToggle={() =>
              setShownPasswords((current) => ({
                ...current,
                newPassword: !current.newPassword,
              }))
            }
          />
          <PasswordFieldControl
            id="confirmNewPassword"
            label="Konfirmasi Kata Sandi Baru"
            placeholder="Ulangi kata sandi baru"
            value={confirmNewPassword}
            shown={shownPasswords.confirmNewPassword}
            error={errors.confirmNewPassword}
            disabled={busy}
            onChange={(value) => {
              setConfirmNewPassword(value);
              clearFieldError("confirmNewPassword");
              clearPasswordError();
            }}
            onToggle={() =>
              setShownPasswords((current) => ({
                ...current,
                confirmNewPassword: !current.confirmNewPassword,
              }))
            }
          />
        </div>

        {submitError || passwordError || profileError ? (
          <div
            role="alert"
            aria-live="assertive"
            className="mt-5 rounded-lg border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive"
          >
            {submitError ?? passwordError ?? profileError}
          </div>
        ) : null}
        {successMessage ? (
          <div
            role="status"
            aria-live="polite"
            className="mt-5 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm font-medium text-primary"
          >
            {successMessage}
          </div>
        ) : null}
      </div>

      <ProfileEditActionBar>
        <Button
          type="button"
          variant="outline"
          className="h-12 flex-1 rounded-lg border-[#6f7a6f] text-sm font-semibold"
          onClick={onCancel}
          disabled={busy}
        >
          Batal
        </Button>
        <Button
          type="submit"
          className="h-12 flex-1 rounded-lg bg-[#2d9354] text-sm font-semibold hover:bg-[#2d9354]/90"
          disabled={busy || noChanges}
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Save className="h-4 w-4" aria-hidden />
          )}
          {busy ? "Menyimpan..." : "Simpan Perubahan"}
        </Button>
      </ProfileEditActionBar>
    </form>
  );
}

interface FormFieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

function FormField({ id, label, error, hint, icon, children }: FormFieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-sm font-semibold text-muted-foreground">
        {label}
      </Label>
      <div className="relative">
        {icon ? (
          <div className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-muted-foreground">
            {icon}
          </div>
        ) : null}
        {children}
      </div>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface PasswordFieldControlProps {
  id: PasswordField;
  label: string;
  placeholder: string;
  value: string;
  shown: boolean;
  error?: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onToggle: () => void;
}

function PasswordFieldControl({
  id,
  label,
  placeholder,
  value,
  shown,
  error,
  disabled,
  onChange,
  onToggle,
}: PasswordFieldControlProps) {
  return (
    <FormField
      id={id}
      label={label}
      error={error}
      icon={<Lock className="h-4 w-4" aria-hidden />}
    >
      <Input
        id={id}
        name={id}
        type={shown ? "text" : "password"}
        autoComplete={id === "currentPassword" ? "current-password" : "new-password"}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className="h-14 rounded-lg bg-card pl-10 pr-11"
      />
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        aria-label={shown ? `Sembunyikan ${label.toLowerCase()}` : `Tampilkan ${label.toLowerCase()}`}
        className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
      >
        {shown ? (
          <EyeOff className="h-4 w-4" aria-hidden />
        ) : (
          <Eye className="h-4 w-4" aria-hidden />
        )}
      </button>
    </FormField>
  );
}
