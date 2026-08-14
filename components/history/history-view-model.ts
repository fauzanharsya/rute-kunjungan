import type { OptimizedRouteResult, RoutePlanSummary, RouteStopSnapshot } from "@/types/domain";

export function formatHistoryDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function getHistoryCustomerStops(
  detail: OptimizedRouteResult | null | undefined,
): RouteStopSnapshot[] {
  return detail?.orderedStops.filter((stop) => stop.stopType === "customer") ?? [];
}

export function isGhostCustomer(stop: RouteStopSnapshot): boolean {
  return stop.stopType === "customer" && stop.customerId == null;
}

export function matchesHistorySearch(
  summary: RoutePlanSummary,
  detail: OptimizedRouteResult | null | undefined,
  rawQuery: string,
): boolean {
  const query = rawQuery.trim().toLocaleLowerCase("id-ID");
  if (!query) return true;

  const searchable = [
    formatHistoryDate(summary.createdAt),
    summary.startLabel,
    summary.startAddress,
    summary.endLabel,
    summary.endAddress,
    ...getHistoryCustomerStops(detail).flatMap((stop) => [
      stop.nameSnapshot,
      stop.addressSnapshot,
    ]),
  ];

  return searchable.some((value) =>
    value.toLocaleLowerCase("id-ID").includes(query),
  );
}
