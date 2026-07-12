import { getAuthenticatedUser } from "@/lib/auth/server";
import {
  getVehicleFuelSettings,
  upsertVehicleFuelSettings,
} from "@/lib/db/settings";
import {
  successResponse,
  unauthorizedError,
  validationError,
} from "@/lib/api/response";
import { validateVehicleFuelSettings } from "@/lib/validation/domain";
import type { VehicleFuelSettings } from "@/types/domain";

interface AuthUser {
  id: string;
}

export async function GET(request: Request) {
  return handleGetVehicleFuelSettings(request, {
    getAuthenticatedUser,
    getVehicleFuelSettings,
  });
}

export async function PUT(request: Request) {
  return handlePutVehicleFuelSettings(request, {
    getAuthenticatedUser,
    upsertVehicleFuelSettings,
    validateVehicleFuelSettings,
  });
}

export async function handleGetVehicleFuelSettings(
  _request: Request,
  deps: {
    getAuthenticatedUser: () => Promise<AuthUser | null>;
    getVehicleFuelSettings: (userId: string) => Promise<VehicleFuelSettings>;
  }
) {
  const user = await deps.getAuthenticatedUser();
  if (!user) {
    return unauthorizedError();
  }

  const settings = await deps.getVehicleFuelSettings(user.id);
  return successResponse(settings);
}

export async function handlePutVehicleFuelSettings(
  request: Request,
  deps: {
    getAuthenticatedUser: () => Promise<AuthUser | null>;
    upsertVehicleFuelSettings: (input: {
      userId: string;
      data: VehicleFuelSettings;
    }) => Promise<VehicleFuelSettings>;
    validateVehicleFuelSettings: (input: unknown) => {
      valid: boolean;
      errors: Array<{ field: string; message: string }>;
    };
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

  const validation = deps.validateVehicleFuelSettings(body);
  if (!validation.valid) {
    return validationError(validation.errors);
  }

  const data = body as VehicleFuelSettings;
  const settings = await deps.upsertVehicleFuelSettings({
    userId: user.id,
    data,
  });

  return successResponse(settings);
}
