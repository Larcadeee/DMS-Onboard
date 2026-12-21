"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest, query as buildQuery } from "@/lib/api/client";

type QueryParams = Record<string, string | number | undefined | null>;

export interface ApiOptions {
  timeoutMs?: number;
  query?: QueryParams;
  filters?: QueryParams;
}

interface ApiState<T> {
  data: T | null;
  loading: boolean;
  error: string;
  refetch: () => Promise<void>;
  setData: (value: T | null) => void;
}

const responseCache = new Map<string, unknown>();
// Requests that are still in flight, keyed by URL. Two components that mount
// with the same endpoint (for example the sidebar and the activity page, or a
// React Strict Mode double mount) share one network request instead of
// firing duplicates.
const inFlightRequests = new Map<string, Promise<unknown>>();

function sharedRequest<T>(url: string, signal: AbortSignal): Promise<T> {
  const existing = inFlightRequests.get(url);
  if (existing) return existing as Promise<T>;

  const promise = apiRequest(url, { signal }).then((result) => {
    responseCache.set(url, result);
    return result;
  });

  inFlightRequests.set(url, promise);
  promise
    .finally(() => {
      if (inFlightRequests.get(url) === promise) inFlightRequests.delete(url);
    })
    .catch(() => undefined);

  return promise as Promise<T>;
}

export function clearApiCache(): void {
  responseCache.clear();
}

export function useApi<T>(
  endpoint: string | null,
  options?: number | ApiOptions | QueryParams
): ApiState<T> {
  const optionsObject = typeof options === "object" && options !== null
    ? (options as ApiOptions & QueryParams)
    : undefined;
  const timeoutMs = typeof options === "number"
    ? options
    : typeof optionsObject?.timeoutMs === "number"
      ? optionsObject.timeoutMs
      : undefined;
  const rawParams: QueryParams | undefined = optionsObject
    ? ("query" in optionsObject || "filters" in optionsObject || "timeoutMs" in optionsObject
        ? (optionsObject.query ?? optionsObject.filters)
        : optionsObject)
    : undefined;

  const queryString = rawParams ? buildQuery(rawParams) : "";
  const requestUrl = endpoint
    ? queryString
      ? `${endpoint}${endpoint.includes("?") ? "&" : "?"}${queryString.slice(1)}`
      : endpoint
    : null;

  const [data, setData] = useState<T | null>(() => (requestUrl ? ((responseCache.get(requestUrl) as T | undefined) ?? null) : null));
  const [loading, setLoading] = useState(() => Boolean(requestUrl) && !responseCache.has(requestUrl as string));
  const [error, setError] = useState("");
  const mounted = useRef(true);
  const requestId = useRef(0);
  const controller = useRef<AbortController | null>(null);
  // Per-component automatic endpoint tracking (not shared across components)
  const automaticEndpoint = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const pendingController = controller.current;
      queueMicrotask(() => {
        if (!mounted.current) {
          requestId.current += 1;
          pendingController?.abort();
        }
      });
    };
  }, []);

  const load = useCallback(async () => {
    if (!requestUrl) {
      setData(null);
      setLoading(false);
      setError("");
      return;
    }

    const cached = responseCache.get(requestUrl) as T | undefined;
    const currentRequest = ++requestId.current;
    controller.current?.abort();
    const requestController = new AbortController();
    controller.current = requestController;
    let timedOut = false;
    const timeout = typeof timeoutMs === "number" && Number.isFinite(timeoutMs) && timeoutMs > 0
      ? window.setTimeout(() => {
          timedOut = true;
          requestController.abort();
        }, timeoutMs)
      : undefined;

    if (cached !== undefined) {
      setData(cached);
    } else {
      setData(null);
    }

    setLoading(cached === undefined);
    setError("");

    try {
      const result = await sharedRequest(requestUrl, requestController.signal) as T;
      responseCache.set(requestUrl, result);

      if (mounted.current && currentRequest === requestId.current) {
        setData(result);
      }
    } catch (err) {
      if (mounted.current && currentRequest === requestId.current) {
        setError(
          timedOut
            ? "The request timed out. Check your connection and try again."
            : err instanceof Error
              ? err.message
              : "Unable to load data."
        );
      }
    } finally {
      if (timeout !== undefined) window.clearTimeout(timeout);
      if (mounted.current && currentRequest === requestId.current) {
        setLoading(false);
      }
    }
  }, [requestUrl, timeoutMs]);

  useEffect(() => {
    if (automaticEndpoint.current === requestUrl) return;
    automaticEndpoint.current = requestUrl;
    void load();
  }, [requestUrl, load]);

  return { data, loading, error, refetch: () => load(), setData };
}

export function useDebounced<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
