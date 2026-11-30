'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  fetchFeed, initialState, toErrorState, type FeedResult, type FeedState,
} from '../lib/client-feed.ts';
import { banner, type Banner } from '../lib/banner.ts';

export type FeedContextValue = {
  state: FeedState;
  rows: FeedResult['rows'] | null;
  meta: FeedResult['meta'] | null;
  banner: Banner | null;
  retry: () => void;
};
const Ctx = createContext<FeedContextValue | null>(null);

/**
 * Single client provider that fetches /data/feed.json once per page load and shares the
 * decoded Vacancy[] across client navigation (spec section 12 / job brief).
 */
export function FeedProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<FeedState>(initialState);
  const [now] = useState<number>(() => Date.now());
  const [tick, setTick] = useState(0);
  const attempt = useRef(0);

  useEffect(() => {
    let live = true;
    const n = ++attempt.current;
    fetchFeed()
      .then((r) => {
        if (live && attempt.current === n) setState({ status: 'ready', result: r, error: null });
      })
      .catch((e) => {
        if (live && attempt.current === n) setState(toErrorState(e));
      });
    return () => {
      live = false;
    };
  }, [tick]);

  const retry = useCallback(() => {
    setState(initialState());
    setTick((t) => t + 1);
  }, []);

  const value = useMemo<FeedContextValue>(() => {
    const meta = state.result?.meta ?? null;
    return {
      state,
      rows: state.result?.rows ?? null,
      meta,
      banner: meta ? banner(meta, now) : null,
      retry,
    };
  }, [state, now, retry]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFeed(): FeedContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useFeed outside FeedProvider');
  return v;
}
