import { useSyncExternalStore } from 'react';
import { daysLeft } from '../lib/countdown.ts';

const subscribe = (cb: () => void) => {
  const t = setInterval(cb, 60_000);
  return () => clearInterval(t);
};

/** Days to registration close. Null on the server and first paint so markup never mismatches. */
export function useDaysLeft(): number | null {
  return useSyncExternalStore(subscribe, () => daysLeft(Date.now()), () => null);
}
