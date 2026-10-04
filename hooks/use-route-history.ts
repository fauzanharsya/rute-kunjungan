"use client";

import * as React from "react";
import { acknowledgeCacheMutation, beginCacheRead, commitCacheRead, getCacheInvalidationRevision, getIdentityCacheOwner, getServerCacheInvalidationRevision, getServerCacheSnapshot, invalidateIdentityCache, isCacheAuthorizationError, isCacheTicketCurrent, patchCachedList, readIdentityCache, setVerifiedAccountCacheOwner, subscribeIdentityCache, type CacheOwner } from "@/lib/data/identity-cache";
import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import {
  createAccountRouteHistoryAdapter,
  createGuestRouteHistoryAdapter,
  selectRouteHistoryAdapter,
  type RouteHistoryAdapter,
  type RouteHistoryMode,
} from "@/lib/route-history/adapters";
import {
  createRouteHistoryOperationContext,
  createRouteHistoryReadinessEpoch,
  deriveRouteHistoryIdentity,
  getRouteHistoryIdentityKey,
  isRouteHistoryOperationContextCurrent,
  isRouteHistoryReadinessPublished,
  isRouteHistoryRequestCurrent,
  runRouteHistoryOperation,
  type RouteHistoryOperationContext,
  type RouteHistoryReadinessEpoch,
} from "@/lib/route-history/operation-context";
import type { OptimizedRouteResult, RoutePlanSummary } from "@/types/domain";

const adapters = {
  guest: createGuestRouteHistoryAdapter(),
  account: createAccountRouteHistoryAdapter(),
};
const emptyHistory: RoutePlanSummary[] = [];

export interface UseRouteHistoryReturn {
  mode: RouteHistoryMode | null;
  userId: string | null;
  history: RoutePlanSummary[];
  detail: OptimizedRouteResult | null;
  loading: boolean;
  detailLoading: boolean;
  deletingRoutePlanId: string | null;
  deletingRoutePlanIds: ReadonlySet<string>;
  error: string | null;
  detailError: string | null;
  deleteError: string | null;
  refresh: () => Promise<void>;
  getDetail: (routePlanId: string) => Promise<OptimizedRouteResult>;
  deleteHistory: (routePlanId: string) => Promise<void>;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Operasi riwayat gagal.";
}

export function useRouteHistory(): UseRouteHistoryReturn {
  const { status, user, refresh: recoverAuth } = useAuthSession();
  const userId = user?.id;
  const identity = React.useMemo(
    () => deriveRouteHistoryIdentity(status, userId ? { id: userId } : null),
    [status, userId],
  );
  const identityKey = getRouteHistoryIdentityKey(identity);
  const owner = getIdentityCacheOwner(identity.mode, identity.userId);
  const cached = React.useSyncExternalStore(subscribeIdentityCache, React.useCallback(() => readIdentityCache<RoutePlanSummary[]>(owner, "history"), [owner]), getServerCacheSnapshot);
  const invalidationRevision = React.useSyncExternalStore(subscribeIdentityCache, React.useCallback(() => getCacheInvalidationRevision(owner, "history"), [owner]), getServerCacheInvalidationRevision);
  const renderEpoch = React.useMemo(
    () => createRouteHistoryReadinessEpoch(`${identityKey}:${owner?.epoch ?? "pending"}`),
    [identityKey, owner],
  );
  const identityRef = React.useRef(identity);
  const generationRef = React.useRef(0);
  const publishedContextRef = React.useRef<RouteHistoryOperationContext | null>(null);
  const listSequenceRef = React.useRef(0);
  const listReadRevisionRef = React.useRef<{ owner: CacheOwner | null; revision: number } | null>(null);
  const detailReadRevisionRef = React.useRef<{ owner: CacheOwner | null; id: string; revision: number } | null>(null);
  const detailSequenceRef = React.useRef(0);
  const deleteSequencesRef = React.useRef(new Map<string, number>());
  const [loadedEpoch, setLoadedEpoch] = React.useState<RouteHistoryReadinessEpoch | null>(null);
  const [detail, setDetail] = React.useState<OptimizedRouteResult | null>(null);
  const [selectedDetailId, setSelectedDetailId] = React.useState<string | null>(null);
  const cachedSelectedDetail = React.useSyncExternalStore(subscribeIdentityCache, React.useCallback(() => selectedDetailId ? readIdentityCache<OptimizedRouteResult>(owner, `history:${selectedDetailId}`) : null, [owner, selectedDetailId]), getServerCacheSnapshot);
  const detailInvalidationRevision = React.useSyncExternalStore(subscribeIdentityCache, React.useCallback(() => selectedDetailId ? getCacheInvalidationRevision(owner, `history:${selectedDetailId}`) : 0, [owner, selectedDetailId]), getServerCacheInvalidationRevision);
  const [loading, setLoading] = React.useState(identity.mode !== null);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [deletingRoutePlanId, setDeletingRoutePlanId] = React.useState<string | null>(null);
  const [deletingRoutePlanIds, setDeletingRoutePlanIds] = React.useState<ReadonlySet<string>>(new Set());
  const [error, setError] = React.useState<string | null>(null);
  const [detailError, setDetailError] = React.useState<string | null>(null);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  const getCurrentContext = React.useCallback((): RouteHistoryOperationContext =>
    createRouteHistoryOperationContext(identityRef.current, generationRef.current), []);

  React.useLayoutEffect(() => {
    generationRef.current += 1;
    identityRef.current = identity;
    publishedContextRef.current = null;
    return () => {
      generationRef.current += 1;
      identityRef.current = { mode: null, userId: null };
      publishedContextRef.current = null;
    };
  }, [renderEpoch, identity]);

  const getAdapter = React.useCallback((): { adapter: RouteHistoryAdapter; context: RouteHistoryOperationContext } => {
    const context = getCurrentContext();
    const publishedContext = publishedContextRef.current;
    if (
      context.mode === null ||
      publishedContext === null ||
      !isRouteHistoryOperationContextCurrent(context, publishedContext)
      || (context.mode === "account" && !getIdentityCacheOwner("account", context.userId))
    ) {
      throw new Error("Mode riwayat belum tersedia.");
    }
    return { adapter: selectRouteHistoryAdapter(context.mode, adapters), context };
  }, [getCurrentContext]);

  const refresh = React.useCallback(async (): Promise<void> => {
    const selected = getAdapter();
    const selectedOwner = getIdentityCacheOwner(selected.context.mode, selected.context.userId);
    const ticket = beginCacheRead(selectedOwner, "history");
    listReadRevisionRef.current = { owner: selectedOwner, revision: getCacheInvalidationRevision(selectedOwner, "history") };
    const background = readIdentityCache(selectedOwner, "history") !== null;
    const sequence = ++listSequenceRef.current;
    const token = { context: selected.context, sequence };
    setLoading(!background);
    setError(null);
    try {
      await runRouteHistoryOperation(selected.context, getCurrentContext, async () => commitCacheRead(ticket, await selected.adapter.list()));
    } catch (operationError) {
      if (isRouteHistoryRequestCurrent(token, getCurrentContext(), listSequenceRef.current) && (!ticket || isCacheTicketCurrent(ticket))) {
        if (isCacheAuthorizationError(operationError)) {
          invalidateIdentityCache(selectedOwner, "history", true);
          setVerifiedAccountCacheOwner(null);
          setDetail(null);
          setSelectedDetailId(null);
          setError(getErrorMessage(operationError));
          void recoverAuth();
        } else if (!background) setError(getErrorMessage(operationError));
      }
      throw operationError;
    } finally {
      if (isRouteHistoryRequestCurrent(token, getCurrentContext(), listSequenceRef.current) && (!ticket || isCacheTicketCurrent(ticket))) setLoading(false);
    }
  }, [getAdapter, getCurrentContext, recoverAuth]);

  React.useEffect(() => {
    const context = getCurrentContext();
    queueMicrotask(() => {
      if (!isRouteHistoryOperationContextCurrent(context, getCurrentContext())) return;
      setDetail(null);
      setSelectedDetailId(null);
      setError(null);
      setDetailError(null);
      setDeleteError(null);
      setDetailLoading(false);
      setDeletingRoutePlanId(null);
      setDeletingRoutePlanIds(new Set());
      listSequenceRef.current += 1;
      detailSequenceRef.current += 1;
      deleteSequencesRef.current.clear();
      publishedContextRef.current = context;
      setLoadedEpoch(renderEpoch);
      if (identity.mode === null) {
        setLoading(true);
        return;
      }
      void refresh().catch(() => undefined);
    });
  }, [renderEpoch, identity.mode, refresh, getCurrentContext, owner]);

  React.useEffect(() => {
    if (!invalidationRevision || loadedEpoch !== renderEpoch || !publishedContextRef.current) return;
    const attempted = listReadRevisionRef.current;
    if (attempted?.owner === owner && attempted.revision === invalidationRevision) return;
    void refresh().catch(() => undefined);
  }, [invalidationRevision, loadedEpoch, renderEpoch, owner, refresh]);

  const getDetail = React.useCallback(async (routePlanId: string): Promise<OptimizedRouteResult> => {
    const selected = getAdapter();
    const selectedOwner = getIdentityCacheOwner(selected.context.mode, selected.context.userId);
    const resource = `history:${routePlanId}` as const;
    const ticket = beginCacheRead(selectedOwner, resource);
    detailReadRevisionRef.current = { owner: selectedOwner, id: routePlanId, revision: getCacheInvalidationRevision(selectedOwner, resource) };
    const sequence = ++detailSequenceRef.current;
    const token = { context: selected.context, sequence };
    const cachedDetail = readIdentityCache<OptimizedRouteResult>(selectedOwner, resource);
    setSelectedDetailId(routePlanId);
    setDetailLoading(!cachedDetail);
    setDetail(cachedDetail?.data ?? null);
    setDetailError(null);
    try {
      const next = await runRouteHistoryOperation(selected.context, getCurrentContext, async () => {
        const result = await selected.adapter.getDetail(routePlanId);
        if (ticket && !isCacheTicketCurrent(ticket)) throw new Error("Pratinjau riwayat telah berubah.");
        return commitCacheRead(ticket, result);
      });
      if (isRouteHistoryRequestCurrent(token, getCurrentContext(), detailSequenceRef.current)) setDetail(next);
      return next;
    } catch (operationError) {
      if (isCacheAuthorizationError(operationError) && (!ticket || isCacheTicketCurrent(ticket))) {
        invalidateIdentityCache(selectedOwner, resource, true);
        setVerifiedAccountCacheOwner(null);
        setDetail(null);
        setSelectedDetailId(null);
        void recoverAuth();
      }
      if (isRouteHistoryRequestCurrent(token, getCurrentContext(), detailSequenceRef.current) && (!ticket || isCacheTicketCurrent(ticket)) && (!cachedDetail || isCacheAuthorizationError(operationError))) setDetailError(getErrorMessage(operationError));
      throw operationError;
    } finally {
      if (isRouteHistoryRequestCurrent(token, getCurrentContext(), detailSequenceRef.current) && (!ticket || isCacheTicketCurrent(ticket))) setDetailLoading(false);
    }
  }, [getAdapter, getCurrentContext, recoverAuth]);

  React.useEffect(() => {
    if (!selectedDetailId || !detailInvalidationRevision || loadedEpoch !== renderEpoch || !publishedContextRef.current) return;
    const snapshot = readIdentityCache(owner, `history:${selectedDetailId}`);
    if (!snapshot?.dirty && !(snapshot === null && detailLoading)) return;
    const attempted = detailReadRevisionRef.current;
    if (attempted?.owner === owner && attempted.id === selectedDetailId && attempted.revision === detailInvalidationRevision) return;
    void getDetail(selectedDetailId).catch(() => undefined);
  }, [selectedDetailId, detailInvalidationRevision, detailLoading, loadedEpoch, renderEpoch, owner, getDetail]);

  const deleteHistory = React.useCallback(async (routePlanId: string): Promise<void> => {
    const selected = getAdapter();
    const selectedOwner = getIdentityCacheOwner(selected.context.mode, selected.context.userId);
    const sequence = (deleteSequencesRef.current.get(routePlanId) ?? 0) + 1;
    deleteSequencesRef.current.set(routePlanId, sequence);
    const token = { context: selected.context, sequence };
    setDeletingRoutePlanId(routePlanId);
    setDeletingRoutePlanIds((currentIds) => new Set(currentIds).add(routePlanId));
    setDeleteError(null);
    try {
      await runRouteHistoryOperation(selected.context, getCurrentContext, () => acknowledgeCacheMutation(selectedOwner, () => selected.adapter.delete(routePlanId), () => {
        patchCachedList<RoutePlanSummary>(selectedOwner, "history", (entries) => entries.filter((entry) => entry.routePlanId !== routePlanId));
        invalidateIdentityCache(selectedOwner, `history:${routePlanId}`, true);
      }, (currentOwner) => {
        invalidateIdentityCache(currentOwner, "history");
        invalidateIdentityCache(currentOwner, `history:${routePlanId}`, true);
      }));
      const current = getCurrentContext();
      if (isRouteHistoryRequestCurrent(token, current, deleteSequencesRef.current.get(routePlanId) ?? 0)) {
        listSequenceRef.current += 1;
        detailSequenceRef.current += 1;
        setLoading(false);
        setDetailLoading(false);
        setDetail((currentDetail) => currentDetail?.routePlanId === routePlanId ? null : currentDetail);
        setSelectedDetailId((currentId) => currentId === routePlanId ? null : currentId);
      }
    } catch (operationError) {
      const current = getCurrentContext();
      if (isRouteHistoryRequestCurrent(token, current, deleteSequencesRef.current.get(routePlanId) ?? 0)) {
        setDeleteError(getErrorMessage(operationError));
        if (isCacheAuthorizationError(operationError)) void recoverAuth();
        else void refresh().catch(() => undefined);
      }
      throw operationError;
    } finally {
      const current = getCurrentContext();
      if (isRouteHistoryRequestCurrent(token, current, deleteSequencesRef.current.get(routePlanId) ?? 0)) {
        setDeletingRoutePlanId((currentId) => currentId === routePlanId ? null : currentId);
        setDeletingRoutePlanIds((currentIds) => {
          const nextIds = new Set(currentIds);
          nextIds.delete(routePlanId);
          return nextIds;
        });
      }
    }
  }, [getAdapter, getCurrentContext, recoverAuth, refresh]);

  const isCurrentIdentity = isRouteHistoryReadinessPublished(renderEpoch, loadedEpoch);
  return {
    mode: isCurrentIdentity ? identity.mode : null,
    userId: isCurrentIdentity ? identity.userId : null,
    history: cached?.data ?? emptyHistory,
    detail: isCurrentIdentity && detail?.routePlanId === selectedDetailId ? cachedSelectedDetail?.data ?? null : null,
    loading: cached ? false : isCurrentIdentity ? loading : true,
    detailLoading: isCurrentIdentity ? detailLoading : false,
    deletingRoutePlanId: isCurrentIdentity ? deletingRoutePlanId : null,
    deletingRoutePlanIds: isCurrentIdentity ? deletingRoutePlanIds : new Set(),
    error: isCurrentIdentity ? error : null,
    detailError: isCurrentIdentity ? detailError : null,
    deleteError: isCurrentIdentity ? deleteError : null,
    refresh,
    getDetail,
    deleteHistory,
  };
}
