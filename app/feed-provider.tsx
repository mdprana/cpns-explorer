'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  fetchFeed, initialState, toErrorState, type FeedResult, type FeedState,
} from '../lib/client-feed.ts';
import { banner, type Banner } from '../lib/banner.ts';
import { availableSelection, readSelection, toggleSelection } from '../lib/formasi.ts';
import { Compare } from './compare.tsx';
import type { Vacancy } from '../lib/wire.ts';

export type FeedContextValue = {
  state: FeedState;
  rows: FeedResult['rows'] | null;
  meta: FeedResult['meta'] | null;
  banner: Banner | null;
  retry: () => void;
  selected: string[];
  toggle: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
  notice: string;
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
  const [selected, setSelected] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    Promise.resolve().then(() => {
      setSelected(readSelection(() => sessionStorage.getItem('cpns-compare-v1')));
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!hydrated || state.status !== 'ready' || !state.result) return;
    const available = new Set(state.result.rows.map((v: Vacancy) => v.id));
    Promise.resolve().then(() => setSelected((ids) => {
      const valid = availableSelection(ids, available);
      if (valid.length !== ids.length) setNotice('Formasi tersimpan yang tidak tersedia telah dihapus.');
      return valid.length === ids.length ? ids : valid;
    }));
  }, [hydrated, state]);

  useEffect(() => {
    if (!hydrated) return;
    try { sessionStorage.setItem('cpns-compare-v1', JSON.stringify(selected)); } catch { return; }
  }, [hydrated, selected]);

  const toggle = useCallback((id: string) => {
    setSelected((ids) => {
      if (!ids.includes(id) && ids.length >= 3) setNotice('Maksimal 3 formasi');
      else setNotice('');
      return toggleSelection(ids, id);
    });
  }, []);
  const remove = useCallback((id: string) => setSelected((ids) => ids.filter((item) => item !== id)), []);
  const clear = useCallback(() => { setSelected([]); setNotice(''); }, []);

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
      retry, selected, toggle, remove, clear, notice,
    };
  }, [state, now, retry, selected, toggle, remove, clear, notice]);

  return <Ctx.Provider value={value}>{children}<Compare /></Ctx.Provider>;
}

export function useFeed(): FeedContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useFeed outside FeedProvider');
  return v;
}
