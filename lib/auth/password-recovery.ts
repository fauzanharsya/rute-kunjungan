import { PROFILE_PASSWORD_MIN_LENGTH } from "@/lib/profile/password";

export const PASSWORD_RECOVERY_MIN_LENGTH = PROFILE_PASSWORD_MIN_LENGTH;

export const PASSWORD_RECOVERY_REQUEST_ACCEPTED_MESSAGE =
  "Jika email terdaftar, tautan pemulihan akan dikirim.";

export type PasswordRecoveryErrorCode =
  | "EMAIL_REQUIRED"
  | "EMAIL_INVALID"
  | "PASSWORD_REQUIRED"
  | "PASSWORD_TOO_SHORT"
  | "PASSWORD_CONFIRMATION_REQUIRED"
  | "PASSWORD_CONFIRMATION_MISMATCH"
  | "REQUEST_FAILED"
  | "UPDATE_FAILED"
  | "SIGN_OUT_FAILED";

export interface PasswordRecoveryError {
  code: PasswordRecoveryErrorCode;
  message: string;
}

export interface RecoveredPasswordInput {
  password: string;
  confirmPassword: string;
}

export type PasswordRecoveryValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: PasswordRecoveryError };

export type PasswordRecoveryOperation = "request" | "update" | "sign-out";

function failure<T>(
  code: PasswordRecoveryErrorCode,
  message: string,
): PasswordRecoveryValidationResult<T> {
  return { ok: false, error: { code, message } };
}

export function validatePasswordRecoveryEmail(
  email: string,
): PasswordRecoveryValidationResult<{ email: string }> {
  const normalizedEmail = email.trim();
  if (normalizedEmail.length === 0) {
    return failure("EMAIL_REQUIRED", "Email wajib diisi.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return failure("EMAIL_INVALID", "Format email tidak valid.");
  }
  return { ok: true, value: { email: normalizedEmail } };
}

export function validateRecoveredPassword(
  input: RecoveredPasswordInput,
): PasswordRecoveryValidationResult<RecoveredPasswordInput> {
  if (input.password.length === 0) {
    return failure("PASSWORD_REQUIRED", "Kata sandi baru wajib diisi.");
  }
  if (input.password.length < PASSWORD_RECOVERY_MIN_LENGTH) {
    return failure(
      "PASSWORD_TOO_SHORT",
      `Kata sandi baru minimal ${PASSWORD_RECOVERY_MIN_LENGTH} karakter.`,
    );
  }
  if (input.confirmPassword.length === 0) {
    return failure(
      "PASSWORD_CONFIRMATION_REQUIRED",
      "Konfirmasi kata sandi baru wajib diisi.",
    );
  }
  if (input.confirmPassword !== input.password) {
    return failure(
      "PASSWORD_CONFIRMATION_MISMATCH",
      "Konfirmasi kata sandi baru tidak cocok.",
    );
  }
  return {
    ok: true,
    value: {
      password: input.password,
      confirmPassword: input.confirmPassword,
    },
  };
}

export function buildPasswordRecoveryRedirectUrl(origin: string): string {
  const parsed = new URL(origin);
  if (
    parsed.origin === "null" ||
    (parsed.protocol !== "http:" && parsed.protocol !== "https:")
  ) {
    throw new TypeError("Invalid application origin");
  }
  return `${parsed.origin}/auth/callback/recovery`;
}

export function sanitizePasswordRecoveryError(
  error: unknown,
  operation: PasswordRecoveryOperation,
): PasswordRecoveryError {
  void error;
  if (operation === "request") {
    return {
      code: "REQUEST_FAILED",
      message:
        "Permintaan pemulihan belum dapat diproses. Silakan coba lagi.",
    };
  }
  if (operation === "sign-out") {
    return {
      code: "SIGN_OUT_FAILED",
      message:
        "Kata sandi berhasil diperbarui, tetapi sesi belum dapat diakhiri. Silakan keluar dari akun secara manual.",
    };
  }
  return {
    code: "UPDATE_FAILED",
    message: "Kata sandi belum dapat diperbarui. Silakan coba lagi.",
  };
}
