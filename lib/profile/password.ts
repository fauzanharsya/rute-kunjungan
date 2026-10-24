import { ProfileStaleOperationError } from "@/lib/profile/errors";
import {
  runProfileOperation,
  type ProfileOperationContext,
} from "@/lib/profile/operation-context";

export const PROFILE_PASSWORD_MIN_LENGTH = 8;

export interface ProfilePasswordInput {
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}

export interface SupabasePasswordUpdatePayload {
  password: string;
  current_password: string;
}

export interface ProfilePasswordAuthClient {
  updateUser: (
    attributes: SupabasePasswordUpdatePayload,
  ) => Promise<{ error: unknown }>;
}

export interface ProfilePasswordPendingOperation {
  epoch: object;
  promise: Promise<void>;
}

export function resolveProfilePasswordOperation(
  pending: ProfilePasswordPendingOperation | null,
  epoch: object,
  createOperation: () => Promise<void>,
): ProfilePasswordPendingOperation {
  return pending?.epoch === epoch
    ? pending
    : { epoch, promise: createOperation() };
}

export type ProfilePasswordErrorCode =
  | "AUTHENTICATED_ACCOUNT_REQUIRED"
  | "CURRENT_PASSWORD_REQUIRED"
  | "NEW_PASSWORD_REQUIRED"
  | "NEW_PASSWORD_TOO_SHORT"
  | "PASSWORD_CONFIRMATION_REQUIRED"
  | "PASSWORD_CONFIRMATION_MISMATCH"
  | "PASSWORD_UNCHANGED"
  | "CURRENT_PASSWORD_INVALID"
  | "NEW_PASSWORD_REJECTED"
  | "PASSWORD_UPDATE_FAILED";

export class ProfilePasswordError extends Error {
  constructor(
    message: string,
    public readonly code: ProfilePasswordErrorCode,
  ) {
    super(message);
    this.name = "ProfilePasswordError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function validateProfilePasswordInput(
  input: ProfilePasswordInput,
): void {
  if (input.currentPassword.trim().length === 0) {
    throw new ProfilePasswordError(
      "Kata sandi saat ini wajib diisi.",
      "CURRENT_PASSWORD_REQUIRED",
    );
  }
  if (input.newPassword.length === 0) {
    throw new ProfilePasswordError(
      "Kata sandi baru wajib diisi.",
      "NEW_PASSWORD_REQUIRED",
    );
  }
  if (input.newPassword.length < PROFILE_PASSWORD_MIN_LENGTH) {
    throw new ProfilePasswordError(
      `Kata sandi baru minimal ${PROFILE_PASSWORD_MIN_LENGTH} karakter.`,
      "NEW_PASSWORD_TOO_SHORT",
    );
  }
  if (input.confirmNewPassword.length === 0) {
    throw new ProfilePasswordError(
      "Konfirmasi kata sandi baru wajib diisi.",
      "PASSWORD_CONFIRMATION_REQUIRED",
    );
  }
  if (input.confirmNewPassword !== input.newPassword) {
    throw new ProfilePasswordError(
      "Konfirmasi kata sandi baru tidak cocok.",
      "PASSWORD_CONFIRMATION_MISMATCH",
    );
  }
  if (input.currentPassword === input.newPassword) {
    throw new ProfilePasswordError(
      "Kata sandi baru harus berbeda dari kata sandi saat ini.",
      "PASSWORD_UNCHANGED",
    );
  }
}

export function parseProfilePasswordUpdateError(
  error: unknown,
): ProfilePasswordError {
  const code =
    isRecord(error) && typeof error.code === "string"
      ? error.code.toLowerCase()
      : "";
  const message =
    isRecord(error) && typeof error.message === "string"
      ? error.message.toLowerCase()
      : "";

  if (
    code === "invalid_credentials" ||
    code === "current_password_invalid" ||
    (message.includes("password") &&
      (message.includes("invalid") ||
        message.includes("incorrect") ||
        message.includes("wrong")))
  ) {
    return new ProfilePasswordError(
      "Kata sandi saat ini tidak benar.",
      "CURRENT_PASSWORD_INVALID",
    );
  }
  if (code === "weak_password" || message.includes("weak password")) {
    return new ProfilePasswordError(
      "Kata sandi baru tidak memenuhi persyaratan keamanan akun.",
      "NEW_PASSWORD_REJECTED",
    );
  }
  return new ProfilePasswordError(
    "Kata sandi belum dapat diperbarui. Silakan coba lagi.",
    "PASSWORD_UPDATE_FAILED",
  );
}

export async function updateProfilePasswordForContext(
  context: ProfileOperationContext,
  getCurrentContext: () => ProfileOperationContext,
  input: ProfilePasswordInput,
  authClient: ProfilePasswordAuthClient,
): Promise<void> {
  if (context.mode !== "account" || !context.userId) {
    throw new ProfilePasswordError(
      "Perubahan kata sandi memerlukan akun yang telah terautentikasi.",
      "AUTHENTICATED_ACCOUNT_REQUIRED",
    );
  }
  validateProfilePasswordInput(input);

  await runProfileOperation(context, getCurrentContext, async () => {
    let error: unknown;
    try {
      ({ error } = await authClient.updateUser({
        password: input.newPassword,
        current_password: input.currentPassword,
      }));
    } catch (updateError) {
      throw parseProfilePasswordUpdateError(updateError);
    }
    if (error) throw parseProfilePasswordUpdateError(error);
  });
}

export function toProfilePasswordError(error: unknown): ProfilePasswordError {
  if (error instanceof ProfilePasswordError) return error;
  if (error instanceof ProfileStaleOperationError) throw error;
  return new ProfilePasswordError(
    "Kata sandi belum dapat diperbarui. Silakan coba lagi.",
    "PASSWORD_UPDATE_FAILED",
  );
}
