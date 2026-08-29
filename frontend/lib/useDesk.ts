'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { HAS_CONTRACT } from './config';
import {
  fetchCategoryCounts,
  fetchComparables,
  fetchPage,
  fetchSummary,
} from './genlayer';
import type {
  ComparablesResult,
  DeskSummary,
  Listing,
} from './types';

// Slow view polling. Bradbury rate-limits reads, so a long interval is used and
// polling pauses while a write transaction is in flight.
const VIEW_POLL_MS = 90_000;
const PAGE_LIMIT = 20;

export interface DeskState {
  ready: boolean;
  configured: boolean;
  loading: boolean;
  error: string | null;
  summary: DeskSummary | null;
  counts: Record<string, number>;
  listings: Listing[];
  selectedId: string | null;
  selected: Listing | null;
  comparables: ComparablesResult | null;
  lastSync: number | null;
}

export function useDesk(pollPaused: boolean) {
  const [state, setState] = useState<DeskState>({
    ready: false,
    configured: HAS_CONTRACT,
    loading: false,
    error: null,
    summary: null,
    counts: {},
    listings: [],
    selectedId: null,
    selected: null,
    comparables: null,
    lastSync: null,
  });

  const pausedRef = useRef(pollPaused);
  pausedRef.current = pollPaused;
  const selectedRef = useRef<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!HAS_CONTRACT) {
      setState((s) => ({ ...s, ready: true, configured: false }));
      return;
    }
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const [summary, counts] = await Promise.all([
        fetchSummary(),
        fetchCategoryCounts(),
      ]);

      // Page through listings, capped so a large desk stays responsive.
      const items: Listing[] = [];
      let offset = 0;
      for (let guard = 0; guard < 20; guard += 1) {
        const page = await fetchPage(offset, PAGE_LIMIT);
        items.push(...page.items);
        if (!page.hasMore || page.items.length === 0) break;
        offset = page.nextOffset;
      }

      setState((s) => ({
        ...s,
        ready: true,
        loading: false,
        summary,
        counts,
        listings: items,
        lastSync: Date.now(),
      }));
    } catch (err) {
      setState((s) => ({
        ...s,
        ready: true,
        loading: false,
        error: err instanceof Error ? err.message : 'Read failed',
      }));
    }
  }, []);

  const select = useCallback(
    async (listingId: string | null) => {
      selectedRef.current = listingId;
      setState((s) => ({
        ...s,
        selectedId: listingId,
        selected: listingId
          ? s.listings.find((l) => l.listingId === listingId) || s.selected
          : null,
        comparables: null,
      }));
      if (!listingId) return;
      try {
        const comps = await fetchComparables(listingId);
        // Guard against a stale response after the operator moved on.
        if (selectedRef.current === listingId) {
          setState((s) => ({ ...s, comparables: comps }));
        }
      } catch {
        // Comparables are supplementary, ignore transient failures.
      }
    },
    [],
  );

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Slow poll loop, paused during writes and when the tab is hidden.
  useEffect(() => {
    if (!HAS_CONTRACT) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    const tick = () => {
      if (pausedRef.current) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      void loadAll();
    };
    timer = setInterval(tick, VIEW_POLL_MS);
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [loadAll]);

  // Keep the selected listing object in sync after refreshes.
  useEffect(() => {
    if (!state.selectedId) return;
    const fresh = state.listings.find((l) => l.listingId === state.selectedId);
    if (fresh && fresh !== state.selected) {
      setState((s) => ({ ...s, selected: fresh }));
    }
  }, [state.listings, state.selectedId, state.selected]);

  return { state, refresh: loadAll, select };
}
