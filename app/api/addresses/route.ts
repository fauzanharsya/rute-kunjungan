import { getAuthenticatedUser } from "@/lib/auth/server";
import { createSavedAddress, listSavedAddresses } from "@/lib/db/addresses";
import {
  successResponse,
  unauthorizedError,
  validationError,
} from "@/lib/api/response";
import { validateAddressInput } from "@/lib/validation/domain";
import type { AddressInput } from "@/lib/validation/domain";
import type { SavedAddress } from "@/types/domain";

interface AuthUser {
  id: string;
}

export async function GET(request: Request) {
  return handleGetAddresses(request, {
    getAuthenticatedUser,
    listSavedAddresses,
  });
}

export async function POST(request: Request) {
  return handleCreateAddress(request, {
    getAuthenticatedUser,
    createSavedAddress,
    validateAddressInput,
  });
}

export async function handleGetAddresses(
  _request: Request,
  deps: {
    getAuthenticatedUser: () => Promise<AuthUser | null>;
    listSavedAddresses: (userId: string) => Promise<SavedAddress[]>;
  }
) {
  const user = await deps.getAuthenticatedUser();
  if (!user) {
    return unauthorizedError();
  }

  const addresses = await deps.listSavedAddresses(user.id);
  return successResponse(addresses);
}

export async function handleCreateAddress(
  request: Request,
  deps: {
    getAuthenticatedUser: () => Promise<AuthUser | null>;
    createSavedAddress: (input: {
      userId: string;
      data: AddressInput;
    }) => Promise<SavedAddress>;
    validateAddressInput: (input: unknown) => {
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

  const validation = deps.validateAddressInput(body);
  if (!validation.valid) {
    return validationError(validation.errors);
  }

  const address = await deps.createSavedAddress({
    userId: user.id,
    data: body as AddressInput,
  });

  return successResponse(address, undefined, 201);
}
