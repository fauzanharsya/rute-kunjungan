import { getAuthenticatedUser } from "@/lib/auth/server";
import {
  deleteSavedAddress,
  getSavedAddress,
  isSavedAddressInActiveServerDraft,
  SavedAddressNotFoundError,
  updateSavedAddress,
} from "@/lib/db/addresses";
import {
  conflictError,
  errorResponse,
  notFoundError,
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

export async function GET(
  request: Request,
  { params }: { params: Promise<{ addressId: string }> }
) {
  const { addressId } = await params;
  return handleGetAddress(request, addressId, {
    getAuthenticatedUser,
    getSavedAddress,
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ addressId: string }> }
) {
  const { addressId } = await params;
  return handleUpdateAddress(request, addressId, {
    getAuthenticatedUser,
    getSavedAddress,
    updateSavedAddress,
    validateAddressInput,
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ addressId: string }> }
) {
  const { addressId } = await params;
  return handleDeleteAddress(request, addressId, {
    getAuthenticatedUser,
    getSavedAddress,
    deleteSavedAddress,
    isSavedAddressInActiveServerDraft,
  });
}

export async function handleGetAddress(
  _request: Request,
  addressId: string,
  deps: {
    getAuthenticatedUser: () => Promise<AuthUser | null>;
    getSavedAddress: (input: {
      userId: string;
      addressId: string;
    }) => Promise<SavedAddress | null>;
  }
) {
  const user = await deps.getAuthenticatedUser();
  if (!user) {
    return unauthorizedError();
  }

  const address = await deps.getSavedAddress({ userId: user.id, addressId });
  if (!address) {
    return notFoundError();
  }

  return successResponse(address);
}

export async function handleUpdateAddress(
  request: Request,
  addressId: string,
  deps: {
    getAuthenticatedUser: () => Promise<AuthUser | null>;
    getSavedAddress: (input: {
      userId: string;
      addressId: string;
    }) => Promise<SavedAddress | null>;
    updateSavedAddress: (input: {
      userId: string;
      addressId: string;
      data: Partial<AddressInput>;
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

  const existing = await deps.getSavedAddress({ userId: user.id, addressId });
  if (!existing) {
    return notFoundError();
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

  try {
    const address = await deps.updateSavedAddress({
      userId: user.id,
      addressId,
      data: body as Partial<AddressInput>,
    });
    return successResponse(address);
  } catch (error) {
    if (error instanceof SavedAddressNotFoundError) {
      return notFoundError();
    }
    return errorResponse(
      "INTERNAL_ERROR",
      error instanceof Error ? error.message : "Gagal memperbarui alamat.",
      500
    );
  }
}

export async function handleDeleteAddress(
  _request: Request,
  addressId: string,
  deps: {
    getAuthenticatedUser: () => Promise<AuthUser | null>;
    getSavedAddress: (input: {
      userId: string;
      addressId: string;
    }) => Promise<SavedAddress | null>;
    deleteSavedAddress: (input: {
      userId: string;
      addressId: string;
    }) => Promise<SavedAddress>;
    isSavedAddressInActiveServerDraft: (addressId: string) => boolean;
  }
) {
  const user = await deps.getAuthenticatedUser();
  if (!user) {
    return unauthorizedError();
  }

  const existing = await deps.getSavedAddress({ userId: user.id, addressId });
  if (!existing) {
    return notFoundError();
  }

  if (deps.isSavedAddressInActiveServerDraft(addressId)) {
    return conflictError(
      "Alamat sedang digunakan dalam rute aktif. Selesaikan atau ubah rute terlebih dahulu."
    );
  }

  try {
    const address = await deps.deleteSavedAddress({
      userId: user.id,
      addressId,
    });
    return successResponse(address);
  } catch (error) {
    if (error instanceof SavedAddressNotFoundError) {
      return notFoundError();
    }
    return errorResponse(
      "INTERNAL_ERROR",
      error instanceof Error ? error.message : "Gagal menghapus alamat.",
      500
    );
  }
}
