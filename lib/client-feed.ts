import { parseFeedText, WireError, type FeedMeta, type Vacancy } from './wire.ts';

export const FEED_URL = '/data/feed.json';
export const CLIENT_BODY_CAP = 8 * 1024 * 1024;

export type FeedErrorKind = 'network' | 'status' | 'too-large' | 'decode';

export class FeedLoadError extends Error {
  kind: FeedErrorKind;
  constructor(kind: FeedErrorKind, message: string) {
    super(message);
    this.kind = kind;
    this.name = 'FeedLoadError';
  }
}

export type FeedResult = { meta: FeedMeta; rows: Vacancy[] };

/**
 * Fetch the WireFeed with a hard 8 MiB body cap and decode it once.
 * Default fetch options are kept as-is (no hand-set cache headers, spec C2).
 */
export async function fetchFeed(
  url: string = FEED_URL,
  init?: RequestInit,
  cap: number = CLIENT_BODY_CAP,
): Promise<FeedResult> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (e) {
    throw new FeedLoadError('network', `fetch failed: ${String(e)}`);
  }
  if (!res.ok) throw new FeedLoadError('status', `status ${res.status}`);
  const text = await readCapped(res, cap);
  try {
    return parseFeedText(text);
  } catch (e) {
    throw new FeedLoadError('decode', e instanceof WireError ? e.message : String(e));
  }
}

export async function readCapped(res: Response, cap: number): Promise<string> {
  const declared = Number(res.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > cap) {
    await res.body?.cancel();
    throw new FeedLoadError('too-large', `declared body ${declared} over cap ${cap}`);
  }
  if (!res.body) throw new FeedLoadError('decode', 'no body');
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > cap) {
      await reader.cancel();
      throw new FeedLoadError('too-large', `body ${total} over cap ${cap}`);
    }
    chunks.push(value);
  }
  const all = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    all.set(c, off);
    off += c.byteLength;
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(all);
  } catch {
    throw new FeedLoadError('decode', 'body is not valid utf-8');
  }
}

export type LoadState = 'loading' | 'error' | 'ready';

export type FeedState = {
  status: LoadState;
  result: FeedResult | null;
  error: FeedLoadError | null;
};

/** Error-state decision is pure so it can be asserted without a browser. */
export function initialState(): FeedState {
  return { status: 'loading', result: null, error: null };
}

export function toErrorState(e: unknown): FeedState {
  const err = e instanceof FeedLoadError ? e : new FeedLoadError('decode', String(e));
  return { status: 'error', result: null, error: err };
}

export const ERROR_TITLE = 'Data tidak dapat dimuat';

export const ERROR_HINT: Record<FeedErrorKind, string> = {
  network: 'Permintaan ke server data gagal.',
  status: 'Server data mengembalikan kesalahan.',
  'too-large': 'Ukuran data melebihi batas yang diizinkan.',
  decode: 'Data yang diterima tidak valid.',
};
