"use client";

import * as React from "react";

import type { OptimizedRouteResult, RoutePlanSummary } from "@/types/domain";

export interface HistoryDetailPreviews {
  details: ReadonlyMap<string, OptimizedRouteResult>;
  loading: boolean;
  failedIds: ReadonlySet<string>;
}

export function isHistoryPreviewLoading(
  historyCount: number,
  isCurrent: boolean,
): boolean {
  return historyCount > 0 && !isCurrent;
}

interface HistoryPreviewRequest {
  identityKey: string;
  routePlanIds: string[];
}

export function createHistoryPreviewRequestKey(
  identityKey: string,
  routePlanIds: readonly string[],
): string {
  return JSON.stringify([identityKey, [...new Set(routePlanIds)]]);
}

function parseHistoryPreviewRequestKey(requestKey: string): HistoryPreviewRequest {
  const parsed: unknown = JSON.parse(requestKey);
  if (
    !Array.isArray(parsed) ||
    parsed.length !== 2 ||
    typeof parsed[0] !== "string" ||
    !Array.isArray(parsed[1]) ||
    !parsed[1].every((routePlanId) => typeof routePlanId === "string")
  ) {
    throw new Error("Kunci permintaan pratinjau riwayat tidak valid.");
  }
  return { identityKey: parsed[0], routePlanIds: parsed[1] };
}

export function useHistoryDetailPreviews(
  history: RoutePlanSummary[],
  identityKey: string,
  getDetail: (routePlanId: string) => Promise<OptimizedRouteResult>,
): HistoryDetailPreviews {
  const requestKey = createHistoryPreviewRequestKey(
    identityKey,
    history.map((entry) => entry.routePlanId),
  );
  const getDetailRef = React.useRef(getDetail);
  const [result, setResult] = React.useState<{
    requestKey: string;
    details: ReadonlyMap<string, OptimizedRouteResult>;
    failedIds: ReadonlySet<string>;
  } | null>(null);

  React.useEffect(() => {
    getDetailRef.current = getDetail;
  }, [getDetail]);

  React.useEffect(() => {
    let current = true;
    const request = parseHistoryPreviewRequestKey(requestKey);

    if (
      request.routePlanIds.length === 0 ||
      request.identityKey.startsWith("pending:")
    ) {
      return () => {
        current = false;
      };
    }

    void Promise.allSettled(
      request.routePlanIds.map(async (routePlanId) => [
        routePlanId,
        await getDetailRef.current(routePlanId),
      ] as const),
    ).then((results) => {
      if (!current) return;
      const nextDetails = new Map<string, OptimizedRouteResult>();
      const nextFailedIds = new Set<string>();
      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          nextDetails.set(result.value[0], result.value[1]);
        } else {
          nextFailedIds.add(request.routePlanIds[index]!);
        }
      });
      setResult({ requestKey, details: nextDetails, failedIds: nextFailedIds });
    });

    return () => {
      current = false;
    };
  }, [requestKey]);

  const isCurrent = result?.requestKey === requestKey;
  return {
    details: isCurrent ? result.details : new Map(),
    failedIds: isCurrent ? result.failedIds : new Set(),
    loading: isHistoryPreviewLoading(history.length, isCurrent),
  };
}
