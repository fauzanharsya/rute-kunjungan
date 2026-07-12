import { getAuthenticatedUser } from "@/lib/auth/server";
import { listRoutePlans } from "@/lib/db/route-history";
import { successResponse, unauthorizedError } from "@/lib/api/response";
import type { RoutePlanSummary } from "@/types/domain";

export async function GET() {
  return handleGetRouteHistory({
    getAuthenticatedUser,
    listRoutePlans,
  });
}

export async function handleGetRouteHistory(deps: {
  getAuthenticatedUser: () => Promise<{ id: string } | null>;
  listRoutePlans: (userId: string) => Promise<RoutePlanSummary[]>;
}) {
  const user = await deps.getAuthenticatedUser();
  if (!user) {
    return unauthorizedError();
  }

  const plans = await deps.listRoutePlans(user.id);
  return successResponse(plans);
}
