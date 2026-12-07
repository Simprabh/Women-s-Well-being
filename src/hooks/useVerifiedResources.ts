import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import type {
  ResourceListResponse,
  VerifiedResourceBase,
} from '../types/safestride';

export type VerifiedResourceStatus =
  | 'unauthenticated'
  | 'loading'
  | 'ready'
  | 'page_excluded_has_more'
  | 'empty'
  | 'unavailable'
  | 'error';

export type ResourceEndpointPath =
  | '/api/resources/awareness'
  | '/api/resources/self-defence'
  | '/api/resources/pcos'
  | '/api/resources/gbv-support'
  | '/api/resources/helplines';

interface UseVerifiedResourcesOptions {
  endpoint: ResourceEndpointPath;
  category?: string | null;
  language?: string | null;
  limit?: number;
}

export function useVerifiedResources<T extends VerifiedResourceBase>({
  endpoint,
  category = null,
  language = null,
  limit = 10,
}: UseVerifiedResourcesOptions) {
  const { session, handleSessionExpired } = useAuth();
  const [status, setStatus] = useState<VerifiedResourceStatus>(
    session?.access_token ? 'loading' : 'unauthenticated'
  );
  const [items, setItems] = useState<T[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [retrievedAt, setRetrievedAt] = useState<string | null>(null);

  const requestSeqRef = useRef(0);
  const itemsRef = useRef<T[]>([]);

  const fetchPage = useCallback(
    async (cursorValue: string | null, append: boolean) => {
      const token = session?.access_token;
      if (!token) {
        itemsRef.current = [];
        setStatus('unauthenticated');
        setItems([]);
        setNextCursor(null);
        setHasMore(false);
        setErrorMessage(null);
        setErrorCode(null);
        return;
      }

      const seq = ++requestSeqRef.current;
      if (append) {
        setLoadingMore(true);
      } else {
        setStatus('loading');
        setErrorMessage(null);
        setErrorCode(null);
      }

      const params = new URLSearchParams();
      params.set('limit', String(limit));
      if (category) params.set('category', category);
      if (language) params.set('language', language);
      if (cursorValue) params.set('cursor', cursorValue);

      try {
        const response = await fetch(`${endpoint}?${params.toString()}`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (seq !== requestSeqRef.current) return;

        if (response.status === 401) {
          itemsRef.current = [];
          setItems([]);
          setStatus('unauthenticated');
          await handleSessionExpired();
          return;
        }

        const payload = (await response.json().catch(() => null)) as
          | ResourceListResponse<T>
          | { error?: string; code?: string }
          | null;

        if (response.status === 503) {
          const errPayload = payload as { error?: string; code?: string } | null;
          if (!append) {
            itemsRef.current = [];
            setItems([]);
          }
          setNextCursor(null);
          setHasMore(false);
          setStatus('unavailable');
          setErrorCode(errPayload?.code ?? 'FIRESTORE_UNAVAILABLE');
          setErrorMessage(
            errPayload?.error ||
              'Verified Firestore resources are temporarily unavailable on this server.'
          );
          return;
        }

        if (!response.ok || !payload || !('items' in payload)) {
          const errPayload = payload as { error?: string; code?: string } | null;
          if (!append) {
            itemsRef.current = [];
            setItems([]);
          }
          setStatus('error');
          setErrorCode(errPayload?.code ?? 'RESOURCE_FETCH_FAILED');
          setErrorMessage(
            errPayload?.error || 'Unable to load verified resources right now.'
          );
          return;
        }

        const merged = append ? [...itemsRef.current, ...payload.items] : payload.items;
        itemsRef.current = merged;
        setItems(merged);
        setNextCursor(payload.pagination.nextCursor);
        setHasMore(payload.pagination.hasMore);
        setRetrievedAt(payload.retrievedAt);
        setErrorMessage(null);
        setErrorCode(null);

        if (merged.length > 0) {
          setStatus('ready');
        } else if (payload.pagination.hasMore && payload.pagination.nextCursor) {
          setStatus('page_excluded_has_more');
        } else {
          setStatus('empty');
        }
      } catch {
        if (seq !== requestSeqRef.current) return;
        if (!append) {
          itemsRef.current = [];
          setItems([]);
        }
        setStatus('error');
        setErrorCode('NETWORK_ERROR');
        setErrorMessage('Network error while checking verified Firestore resources.');
      } finally {
        if (seq === requestSeqRef.current) {
          setLoadingMore(false);
        }
      }
    },
    [category, endpoint, handleSessionExpired, language, limit, session?.access_token]
  );

  useEffect(() => {
    void fetchPage(null, false);
  }, [fetchPage]);

  const reload = useCallback(() => {
    void fetchPage(null, false);
  }, [fetchPage]);

  const loadMore = useCallback(() => {
    if (!hasMore || !nextCursor || loadingMore) return;
    void fetchPage(nextCursor, true);
  }, [fetchPage, hasMore, loadingMore, nextCursor]);

  return {
    status,
    items,
    hasMore,
    nextCursor,
    loadingMore,
    errorMessage,
    errorCode,
    retrievedAt,
    reload,
    loadMore,
  };
}
