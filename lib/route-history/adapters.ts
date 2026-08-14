import {
  deleteGuestHistoryEntry,
  getGuestHistoryEntry,
  listGuestHistory,
} from "@/lib/guest/history";
import type { OptimizedRouteResult, RoutePlanSummary } from "@/types/domain";
import { RouteHistoryClientError } from "./errors";
import {
  parseApiError,
  parseOptimizedRouteResult,
  parseRoutePlanSummaryList,
  parseSuccessData,
  routeResultToSummary,
} from "./parsing";

export type RouteHistoryMode = "guest" | "account";

export interface RouteHistoryAdapter {
  list: () => Promise<RoutePlanSummary[]>;
  getDetail: (routePlanId: string) => Promise<OptimizedRouteResult>;
  delete: (routePlanId: string) => Promise<void>;
}

export interface RouteHistoryAdapters {
  guest: RouteHistoryAdapter;
  account: RouteHistoryAdapter;
}

export function selectRouteHistoryAdapter(mode: RouteHistoryMode, adapters: RouteHistoryAdapters): RouteHistoryAdapter {
  return mode === "guest" ? adapters.guest : adapters.account;
}

async function readBody(response: Response): Promise<unknown> {
  try {
    const body = await response.text();
    return body.trim().length === 0 ? undefined : (JSON.parse(body) as unknown);
  } catch (cause) {
    throw new RouteHistoryClientError("Respons layanan riwayat tidak valid.", "INVALID_RESPONSE", {
      status: response.status,
      cause,
    });
  }
}

async function requestData<T>(
  fetcher: typeof fetch,
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  parser: (value: unknown) => T | null,
): Promise<T> {
  let response: Response;
  try {
    response = await fetcher(input, init);
  } catch (cause) {
    throw new RouteHistoryClientError("Layanan riwayat tidak dapat dihubungi.", "NETWORK_ERROR", { cause });
  }
  const body = await readBody(response);
  if (!response.ok) {
    const error = parseApiError(body);
    throw new RouteHistoryClientError(error.message ?? "Permintaan riwayat gagal.", "API_ERROR", {
      apiCode: error.code,
      status: response.status,
      details: error.details,
    });
  }
  const data = parseSuccessData(body);
  const parsed = parser(data);
  if (data === undefined || parsed === null) {
    throw new RouteHistoryClientError("Data riwayat dari layanan tidak valid.", "INVALID_RESPONSE", {
      status: response.status,
    });
  }
  return parsed;
}

function parseDeletedId(expectedId: string): (value: unknown) => string | null {
  return (value) => {
    if (typeof value !== "object" || value === null || !("id" in value)) return null;
    return value.id === expectedId ? expectedId : null;
  };
}

export function createGuestRouteHistoryAdapter(): RouteHistoryAdapter {
  return {
    list: async () =>
      listGuestHistory().map((entry) => {
        const parsed = parseOptimizedRouteResult(entry);
        const summary = parsed ? routeResultToSummary(parsed) : null;
        if (!summary) {
          throw new RouteHistoryClientError("Data riwayat tamu tidak valid.", "INVALID_RESPONSE");
        }
        return summary;
      }),
    getDetail: async (routePlanId) => {
      const entry = getGuestHistoryEntry(routePlanId);
      if (!entry) {
        throw new RouteHistoryClientError("Riwayat rute tidak ditemukan.", "NOT_FOUND", {
          apiCode: "NOT_FOUND",
          status: 404,
        });
      }
      const parsed = parseOptimizedRouteResult(entry);
      if (!parsed) throw new RouteHistoryClientError("Data riwayat tamu tidak valid.", "INVALID_RESPONSE");
      return parsed;
    },
    delete: async (routePlanId) => deleteGuestHistoryEntry(routePlanId),
  };
}

export function createAccountRouteHistoryAdapter(fetcher: typeof fetch = fetch): RouteHistoryAdapter {
  return {
    list: () => requestData(fetcher, "/api/routes/history", undefined, parseRoutePlanSummaryList),
    getDetail: (routePlanId) =>
      requestData(
        fetcher,
        `/api/routes/history/${encodeURIComponent(routePlanId)}`,
        undefined,
        parseOptimizedRouteResult,
      ),
    delete: async (routePlanId) => {
      await requestData(
        fetcher,
        `/api/routes/history/${encodeURIComponent(routePlanId)}`,
        { method: "DELETE" },
        parseDeletedId(routePlanId),
      );
    },
  };
}
