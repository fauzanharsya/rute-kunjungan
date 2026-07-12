"use client";

import * as React from "react";
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Camera,
  Save,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

export interface ProfileFormValues {
  fullName: string;
  email: string;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ProfileFormProps {
  initialFullName?: string;
  initialEmail?: string;
  onSubmit: (values: ProfileFormValues) => void;
  onCancel: () => void;
}

export function ProfileForm({
  initialFullName = "",
  initialEmail = "",
  onSubmit,
  onCancel,
}: ProfileFormProps) {
  const [fullName, setFullName] = React.useState(initialFullName);
  const [email] = React.useState(initialEmail);
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showCurrent, setShowCurrent] = React.useState(false);
  const [showNew, setShowNew] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (fullName.trim().length === 0) {
      next.fullName = "Nama lengkap wajib diisi.";
    }
    if (newPassword.length > 0) {
      if (currentPassword.length === 0) {
        next.currentPassword = "Masukkan kata sandi saat ini untuk mengubah.";
      }
      if (newPassword.length < 8) {
        next.newPassword = "Kata sandi baru minimal 8 karakter.";
      }
      if (confirmPassword !== newPassword) {
        next.confirmPassword = "Konfirmasi kata sandi tidak cocok.";
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;
    onSubmit({
      fullName: fullName.trim(),
      email,
      currentPassword,
      newPassword,
      confirmPassword,
    });
  };

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-col items-center py-6">
        <div className="relative">
          <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-full border-4 border-background bg-accent shadow-lg">
            <User className="h-12 w-12 text-muted-foreground" aria-hidden />
          </div>
          <button
            type="button"
            aria-label="Ubah foto profil"
            className="absolute bottom-0 right-0 flex h-10 w-10 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Camera className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <FormField
          label="Nama Lengkap"
          error={errors.fullName}
          icon={<User className="h-4 w-4" aria-hidden />}
        >
          <Input
            type="text"
            placeholder="Masukkan nama lengkap"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="h-14 rounded-lg pl-10"
          />
        </FormField>

        <FormField
          label="Email"
          icon={<Mail className="h-4 w-4" aria-hidden />}
        >
          <Input
            type="email"
            value={email}
            disabled
            className="h-14 rounded-lg pl-10"
          />
        </FormField>
      </div>

      <Separator className="my-6" />

      <div className="flex flex-col gap-4">
        <h3 className="text-lg font-semibold text-primary">Keamanan</h3>

        <FormField
          label="Kata Sandi Saat Ini"
          error={errors.currentPassword}
          icon={<Lock className="h-4 w-4" aria-hidden />}
        >
          <Input
            type={showCurrent ? "text" : "password"}
            placeholder="Masukkan kata sandi saat ini"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="h-14 rounded-lg pl-10 pr-10"
          />
          <PasswordToggle
            show={showCurrent}
            onToggle={() => setShowCurrent((s) => !s)}
          />
        </FormField>

        <FormField
          label="Kata Sandi Baru"
          error={errors.newPassword}
          icon={<Lock className="h-4 w-4" aria-hidden />}
        >
          <Input
            type={showNew ? "text" : "password"}
            placeholder="Masukkan kata sandi baru"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="h-14 rounded-lg pl-10 pr-10"
          />
          <PasswordToggle
            show={showNew}
            onToggle={() => setShowNew((s) => !s)}
          />
        </FormField>

        <FormField
          label="Konfirmasi Kata Sandi Baru"
          error={errors.confirmPassword}
          icon={<Lock className="h-4 w-4" aria-hidden />}
        >
          <Input
            type={showConfirm ? "text" : "password"}
            placeholder="Ulangi kata sandi baru"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="h-14 rounded-lg pl-10 pr-10"
          />
          <PasswordToggle
            show={showConfirm}
            onToggle={() => setShowConfirm((s) => !s)}
          />
        </FormField>
      </div>

      <div className="sticky bottom-0 -mx-5 mt-6 border-t border-border bg-card px-5 py-4 shadow-[0px_-4px_6px_-1px_rgba(0,0,0,0.05)]">
        <div className="mx-auto flex max-w-md gap-3">
          <Button
            type="button"
            variant="outline"
            className="h-12 flex-1 rounded-lg border-[#6f7a6f] text-sm font-semibold"
            onClick={onCancel}
          >
            Batal
          </Button>
          <Button
            type="button"
            className="h-12 flex-1 rounded-lg bg-[#2d9354] text-sm font-semibold hover:bg-[#2d9354]/90"
            onClick={handleSubmit}
          >
            <Save className="h-4 w-4" aria-hidden />
            Simpan Perubahan
          </Button>
        </div>
      </div>
    </div>
  );
}

interface FormFieldProps {
  label: string;
  error?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

function FormField({ label, error, icon, children }: FormFieldProps) {
  return (
    <div className="space-y-2">
      <Label className="text-sm font-semibold text-muted-foreground">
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

function PasswordToggle({
  show,
  onToggle,
}: {
  show: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-md"
    >
      {show ? (
        <EyeOff className="h-4 w-4" aria-hidden />
      ) : (
        <Eye className="h-4 w-4" aria-hidden />
      )}
    </button>
  );
}
