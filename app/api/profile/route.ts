import { getAuthenticatedUser } from "@/lib/auth/server";
import { getOrCreateProfile, updateProfile } from "@/lib/db/profile";
import {
  successResponse,
  unauthorizedError,
  validationError,
  errorResponse,
} from "@/lib/api/response";
import type { UserProfile } from "@/types/domain";

interface AuthUser {
  id: string;
  email?: string;
  fullName?: string;
}

export async function GET(request: Request) {
  return handleGetProfile(request, {
    getAuthenticatedUser,
    getOrCreateProfile,
  });
}

export async function PATCH(request: Request) {
  return handlePatchProfile(request, {
    getAuthenticatedUser,
    updateProfile,
  });
}

export async function handleGetProfile(
  _request: Request,
  deps: {
    getAuthenticatedUser: () => Promise<AuthUser | null>;
    getOrCreateProfile: (input: {
      userId: string;
      email: string;
      fullName?: string;
    }) => Promise<UserProfile>;
  }
) {
  const user = await deps.getAuthenticatedUser();
  if (!user) {
    return unauthorizedError();
  }

  const profile = await deps.getOrCreateProfile({
    userId: user.id,
    email: user.email ?? "",
    fullName: user.fullName,
  });

  return successResponse(profile);
}

export async function handlePatchProfile(
  request: Request,
  deps: {
    getAuthenticatedUser: () => Promise<AuthUser | null>;
    updateProfile: (input: {
      userId: string;
      fullName: string;
    }) => Promise<UserProfile>;
  }
) {
  const user = await deps.getAuthenticatedUser();
  if (!user) {
    return unauthorizedError();
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return validationError([
      { field: "body", message: "Body request harus berupa JSON yang valid." },
    ]);
  }

  if (typeof body !== "object" || body === null || typeof (body as { fullName?: unknown }).fullName !== "string") {
    return validationError([
      { field: "fullName", message: "Nama lengkap wajib diisi." },
    ]);
  }

  const fullName = (body as { fullName: string }).fullName.trim();
  if (fullName.length === 0 || fullName.length > 120) {
    return validationError([
      {
        field: "fullName",
        message: "Nama lengkap harus antara 1 dan 120 karakter.",
      },
    ]);
  }

  try {
    const profile = await deps.updateProfile({ userId: user.id, fullName });
    return successResponse(profile);
  } catch (error) {
    return errorResponse(
      "INTERNAL_ERROR",
      error instanceof Error ? error.message : "Gagal memperbarui profil.",
      500
    );
  }
}
