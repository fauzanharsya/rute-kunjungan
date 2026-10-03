"use client";

import * as React from "react";
import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import { getCacheInvalidationRevision, getIdentityCacheOwner, readIdentityCache, subscribeIdentityCache } from "@/lib/data/identity-cache";

import type { OptimizedRouteResult, RoutePlanSummary } from "@/types/domain";

export interface HistoryDetailPreviews {
  details: ReadonlyMap<string, OptimizedRouteResult>;
  loading: boolean;
  failedIds: ReadonlySet<string>;
}
const emptyDetails: ReadonlyMap<string, OptimizedRouteResult> = new Map();
const emptyFailedIds: ReadonlySet<string> = new Set();
function getServerDetails(): ReadonlyMap<string, OptimizedRouteResult> {
  return emptyDetails;
}
function getServerInvalidationKey(): string {
  return "";
}

function createCachedPreviewSnapshot(owner: ReturnType<typeof getIdentityCacheOwner>, ids: readonly string[]): () => ReadonlyMap<string, OptimizedRouteResult> {
  let previous = emptyDetails;
  return () => {
    const next = new Map<string, OptimizedRouteResult>();
    for (const id of ids) {
      const cached = readIdentityCache<OptimizedRouteResult>(owner, `history:${id}`);
      if (cached) next.set(id, cached.data);
    }
    if (next.size === previous.size && [...next].every(([id, value]) => previous.get(id) === value)) return previous;
    previous = next;
    return previous;
  };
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
  const { status, user } = useAuthSession();
  const owner = getIdentityCacheOwner(status === "authenticated" ? "account" : status === "anonymous" ? "guest" : null, user?.id);
  const requestKey = createHistoryPreviewRequestKey(
    identityKey,
    history.map((entry) => entry.routePlanId),
  );
  const getDetailRef = React.useRef(getDetail);
  const [result, setResult] = React.useState<{
    requestKey: string;
    failedIds: ReadonlySet<string>;
  } | null>(null);
  const getDetailsSnapshot = React.useMemo(() => createCachedPreviewSnapshot(owner, parseHistoryPreviewRequestKey(requestKey).routePlanIds), [owner, requestKey]);
  const details = React.useSyncExternalStore(subscribeIdentityCache, getDetailsSnapshot, getServerDetails);
  const getInvalidationKey = React.useCallback(() => parseHistoryPreviewRequestKey(requestKey).routePlanIds.map((id) => getCacheInvalidationRevision(owner, `history:${id}`)).join(","), [owner, requestKey]);
  const invalidationKey = React.useSyncExternalStore(subscribeIdentityCache, getInvalidationKey, getServerInvalidationKey);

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
      const nextFailedIds = new Set<string>();
      results.forEach((result, index) => {
        if (result.status === "rejected") {
          nextFailedIds.add(request.routePlanIds[index]!);
        }
      });
      setResult({ requestKey, failedIds: nextFailedIds });
    });

    return () => {
      current = false;
    };
  }, [requestKey, owner, invalidationKey]);

  const isCurrent = result?.requestKey === requestKey;
  return {
    details,
    failedIds: isCurrent ? result.failedIds : emptyFailedIds,
    loading: isHistoryPreviewLoading(history.length, isCurrent || details.size === history.length),
  };
}
