import { getAuthenticatedUser } from "@/lib/auth/server";
import {
  createCustomer,
  listCustomers,
  isCustomerInActiveServerDraft,
} from "@/lib/db/customers";
import {
  successResponse,
  unauthorizedError,
  validationError,
  conflictError,
} from "@/lib/api/response";
import { validateCustomerInput } from "@/lib/validation/domain";
import type { CustomerInput } from "@/lib/db/customers";
import type { Customer } from "@/types/domain";

export async function GET(request: Request) {
  return handleGetCustomers(request, {
    getAuthenticatedUser,
    listCustomers,
  });
}

export async function POST(request: Request) {
  return handleCreateCustomer(request, {
    getAuthenticatedUser,
    createCustomer,
    validateCustomerInput,
    isCustomerInActiveServerDraft,
  });
}

export async function handleGetCustomers(
  request: Request,
  deps: {
    getAuthenticatedUser: () => Promise<{ id: string } | null>;
    listCustomers: (userId: string, search?: string) => Promise<Customer[]>;
  }
) {
  const user = await deps.getAuthenticatedUser();
  if (!user) {
    return unauthorizedError();
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") ?? undefined;

  const customers = await deps.listCustomers(user.id, search);
  return successResponse(customers);
}

export async function handleCreateCustomer(
  request: Request,
  deps: {
    getAuthenticatedUser: () => Promise<{ id: string } | null>;
    createCustomer: (input: {
      userId: string;
      data: CustomerInput;
    }) => Promise<Customer>;
    validateCustomerInput: (input: unknown) => {
      valid: boolean;
      errors: Array<{ field: string; message: string }>;
    };
    isCustomerInActiveServerDraft: (customerId: string) => boolean;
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

  const validation = deps.validateCustomerInput(body);
  if (!validation.valid) {
    return validationError(validation.errors);
  }

  if (deps.isCustomerInActiveServerDraft("new")) {
    return conflictError();
  }

  const customer = await deps.createCustomer({
    userId: user.id,
    data: body as CustomerInput,
  });
  return successResponse(customer, undefined, 201);
}
