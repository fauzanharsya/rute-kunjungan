import { getAuthenticatedUser } from "@/lib/auth/server";
import {
  deleteRoutePlan,
  getRoutePlanWithStops,
  RoutePlanNotFoundError,
} from "@/lib/db/route-history";
import {
  successResponse,
  unauthorizedError,
  notFoundError,
  errorResponse,
} from "@/lib/api/response";
import type { OptimizedRouteResult } from "@/types/domain";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ routePlanId: string }> },
) {
  const { routePlanId } = await params;
  return handleGetRoutePlanDetail(routePlanId, {
    getAuthenticatedUser,
    getRoutePlanWithStops,
  });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ routePlanId: string }> },
) {
  const { routePlanId } = await params;
  return handleDeleteRoutePlan(routePlanId, {
    getAuthenticatedUser,
    deleteRoutePlan,
  });
}

export async function handleGetRoutePlanDetail(
  routePlanId: string,
  deps: {
    getAuthenticatedUser: () => Promise<{ id: string } | null>;
    getRoutePlanWithStops: (input: {
      userId: string;
      routePlanId: string;
    }) => Promise<OptimizedRouteResult | null>;
  },
) {
  const user = await deps.getAuthenticatedUser();
  if (!user) {
    return unauthorizedError();
  }

  const plan = await deps.getRoutePlanWithStops({
    userId: user.id,
    routePlanId,
  });

  if (!plan) {
    return notFoundError();
  }

  return successResponse(plan);
}

export async function handleDeleteRoutePlan(
  routePlanId: string,
  deps: {
    getAuthenticatedUser: () => Promise<{ id: string } | null>;
    deleteRoutePlan: (input: {
      userId: string;
      routePlanId: string;
    }) => Promise<{ id: string }>;
  },
) {
  const user = await deps.getAuthenticatedUser();
  if (!user) {
    return unauthorizedError();
  }

  try {
    const result = await deps.deleteRoutePlan({
      userId: user.id,
      routePlanId,
    });
    return successResponse(result);
  } catch (error) {
    if (error instanceof RoutePlanNotFoundError) {
      return notFoundError();
    }
    return errorResponse(
      "INTERNAL_ERROR",
      "Gagal menghapus riwayat rute.",
      500,
    );
  }
}
