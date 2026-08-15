"use client";

import * as React from "react";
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
  const { status, user } = useAuthSession();
  const userId = user?.id;
  const identity = React.useMemo(
    () => deriveRouteHistoryIdentity(status, userId ? { id: userId } : null),
    [status, userId],
  );
  const identityKey = getRouteHistoryIdentityKey(identity);
  const renderEpoch = React.useMemo(
    () => createRouteHistoryReadinessEpoch(identityKey),
    [identityKey],
  );
  const identityRef = React.useRef(identity);
  const generationRef = React.useRef(0);
  const publishedContextRef = React.useRef<RouteHistoryOperationContext | null>(null);
  const listSequenceRef = React.useRef(0);
  const detailSequenceRef = React.useRef(0);
  const deleteSequencesRef = React.useRef(new Map<string, number>());
  const [loadedEpoch, setLoadedEpoch] = React.useState<RouteHistoryReadinessEpoch | null>(null);
  const [history, setHistory] = React.useState<RoutePlanSummary[]>([]);
  const [detail, setDetail] = React.useState<OptimizedRouteResult | null>(null);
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
    ) {
      throw new Error("Mode riwayat belum tersedia.");
    }
    return { adapter: selectRouteHistoryAdapter(context.mode, adapters), context };
  }, [getCurrentContext]);

  const refresh = React.useCallback(async (): Promise<void> => {
    const selected = getAdapter();
    const sequence = ++listSequenceRef.current;
    const token = { context: selected.context, sequence };
    setLoading(true);
    setError(null);
    try {
      const next = await runRouteHistoryOperation(selected.context, getCurrentContext, selected.adapter.list);
      if (isRouteHistoryRequestCurrent(token, getCurrentContext(), listSequenceRef.current)) setHistory(next);
    } catch (operationError) {
      if (isRouteHistoryRequestCurrent(token, getCurrentContext(), listSequenceRef.current)) setError(getErrorMessage(operationError));
      throw operationError;
    } finally {
      if (isRouteHistoryRequestCurrent(token, getCurrentContext(), listSequenceRef.current)) setLoading(false);
    }
  }, [getAdapter, getCurrentContext]);

  React.useEffect(() => {
    const context = getCurrentContext();
    queueMicrotask(() => {
      if (!isRouteHistoryOperationContextCurrent(context, getCurrentContext())) return;
      setHistory([]);
      setDetail(null);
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
  }, [renderEpoch, identity.mode, refresh, getCurrentContext]);

  const getDetail = React.useCallback(async (routePlanId: string): Promise<OptimizedRouteResult> => {
    const selected = getAdapter();
    const sequence = ++detailSequenceRef.current;
    const token = { context: selected.context, sequence };
    setDetailLoading(true);
    setDetailError(null);
    try {
      const next = await runRouteHistoryOperation(selected.context, getCurrentContext, () => selected.adapter.getDetail(routePlanId));
      if (isRouteHistoryRequestCurrent(token, getCurrentContext(), detailSequenceRef.current)) setDetail(next);
      return next;
    } catch (operationError) {
      if (isRouteHistoryRequestCurrent(token, getCurrentContext(), detailSequenceRef.current)) setDetailError(getErrorMessage(operationError));
      throw operationError;
    } finally {
      if (isRouteHistoryRequestCurrent(token, getCurrentContext(), detailSequenceRef.current)) setDetailLoading(false);
    }
  }, [getAdapter, getCurrentContext]);

  const deleteHistory = React.useCallback(async (routePlanId: string): Promise<void> => {
    const selected = getAdapter();
    const sequence = (deleteSequencesRef.current.get(routePlanId) ?? 0) + 1;
    deleteSequencesRef.current.set(routePlanId, sequence);
    const token = { context: selected.context, sequence };
    setDeletingRoutePlanId(routePlanId);
    setDeletingRoutePlanIds((currentIds) => new Set(currentIds).add(routePlanId));
    setDeleteError(null);
    try {
      await runRouteHistoryOperation(selected.context, getCurrentContext, () => selected.adapter.delete(routePlanId));
      const current = getCurrentContext();
      if (isRouteHistoryRequestCurrent(token, current, deleteSequencesRef.current.get(routePlanId) ?? 0)) {
        listSequenceRef.current += 1;
        detailSequenceRef.current += 1;
        setLoading(false);
        setDetailLoading(false);
        setHistory((entries) => entries.filter((entry) => entry.routePlanId !== routePlanId));
        setDetail((currentDetail) => currentDetail?.routePlanId === routePlanId ? null : currentDetail);
      }
    } catch (operationError) {
      const current = getCurrentContext();
      if (isRouteHistoryRequestCurrent(token, current, deleteSequencesRef.current.get(routePlanId) ?? 0)) {
        setDeleteError(getErrorMessage(operationError));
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
  }, [getAdapter, getCurrentContext]);

  const isCurrentIdentity = isRouteHistoryReadinessPublished(renderEpoch, loadedEpoch);
  return {
    mode: isCurrentIdentity ? identity.mode : null,
    userId: isCurrentIdentity ? identity.userId : null,
    history: isCurrentIdentity ? history : [],
    detail: isCurrentIdentity ? detail : null,
    loading: isCurrentIdentity ? loading : true,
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
