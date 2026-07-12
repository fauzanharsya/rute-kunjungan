import { getAuthenticatedUser } from "@/lib/auth/server";
import {
  getCustomer,
  updateCustomer,
  deleteCustomer,
  isCustomerInActiveServerDraft,
  CustomerNotFoundError,
} from "@/lib/db/customers";
import {
  successResponse,
  unauthorizedError,
  validationError,
  notFoundError,
  conflictError,
  errorResponse,
} from "@/lib/api/response";
import { validateCustomerInput } from "@/lib/validation/domain";
import type { CustomerInput } from "@/lib/db/customers";
import type { Customer } from "@/types/domain";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ customerId: string }> }
) {
  const { customerId } = await params;
  return handleGetCustomer(request, customerId, {
    getAuthenticatedUser,
    getCustomer,
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ customerId: string }> }
) {
  const { customerId } = await params;
  return handleUpdateCustomer(request, customerId, {
    getAuthenticatedUser,
    getCustomer,
    updateCustomer,
    validateCustomerInput,
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ customerId: string }> }
) {
  const { customerId } = await params;
  return handleDeleteCustomer(request, customerId, {
    getAuthenticatedUser,
    getCustomer,
    deleteCustomer,
    isCustomerInActiveServerDraft,
  });
}

export async function handleGetCustomer(
  _request: Request,
  customerId: string,
  deps: {
    getAuthenticatedUser: () => Promise<{ id: string } | null>;
    getCustomer: (input: {
      userId: string;
      customerId: string;
    }) => Promise<Customer | null>;
  }
) {
  const user = await deps.getAuthenticatedUser();
  if (!user) {
    return unauthorizedError();
  }

  const customer = await deps.getCustomer({ userId: user.id, customerId });
  if (!customer) {
    return notFoundError();
  }

  return successResponse(customer);
}

export async function handleUpdateCustomer(
  request: Request,
  customerId: string,
  deps: {
    getAuthenticatedUser: () => Promise<{ id: string } | null>;
    getCustomer: (input: {
      userId: string;
      customerId: string;
    }) => Promise<Customer | null>;
    updateCustomer: (input: {
      userId: string;
      customerId: string;
      data: Partial<CustomerInput>;
    }) => Promise<Customer>;
    validateCustomerInput: (input: unknown) => {
      valid: boolean;
      errors: Array<{ field: string; message: string }>;
    };
  }
) {
  const user = await deps.getAuthenticatedUser();
  if (!user) {
    return unauthorizedError();
  }

  const existing = await deps.getCustomer({ userId: user.id, customerId });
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

  const validation = deps.validateCustomerInput(body);
  if (!validation.valid) {
    return validationError(validation.errors);
  }

  try {
    const customer = await deps.updateCustomer({
      userId: user.id,
      customerId,
      data: body as Partial<CustomerInput>,
    });
    return successResponse(customer);
  } catch (error) {
    if (error instanceof CustomerNotFoundError) {
      return notFoundError();
    }
    return errorResponse("INTERNAL_ERROR", "Gagal memperbarui pelanggan.", 500);
  }
}

export async function handleDeleteCustomer(
  _request: Request,
  customerId: string,
  deps: {
    getAuthenticatedUser: () => Promise<{ id: string } | null>;
    getCustomer: (input: {
      userId: string;
      customerId: string;
    }) => Promise<Customer | null>;
    deleteCustomer: (input: {
      userId: string;
      customerId: string;
    }) => Promise<Customer>;
    isCustomerInActiveServerDraft: (customerId: string) => boolean;
  }
) {
  const user = await deps.getAuthenticatedUser();
  if (!user) {
    return unauthorizedError();
  }

  const existing = await deps.getCustomer({ userId: user.id, customerId });
  if (!existing) {
    return notFoundError();
  }

  if (deps.isCustomerInActiveServerDraft(customerId)) {
    return conflictError(
      "Pelanggan sedang digunakan dalam rute aktif. Selesaikan atau ubah rute terlebih dahulu."
    );
  }

  try {
    const customer = await deps.deleteCustomer({ userId: user.id, customerId });
    return successResponse(customer);
  } catch (error) {
    if (error instanceof CustomerNotFoundError) {
      return notFoundError();
    }
    return errorResponse("INTERNAL_ERROR", "Gagal menghapus pelanggan.", 500);
  }
}
