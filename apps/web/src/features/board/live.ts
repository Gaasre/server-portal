import type { TileData } from '@server-portal/contract';
import { createSignal, onSettled } from 'solid-js';
import type { Api } from '../../api.ts';

/** A hidden tab lets go of the stream after this long, so a quick look elsewhere costs nothing. */
const HIDDEN_MS = 10_000;
/** A dropped stream opens again after 2, 5, then every 10 seconds. */
const RETRY_MS = [2000, 5000, 10_000];
const MINUTE = 60_000;

/**
 * Every connected tile's latest data, from one stream that stays open while the board shows.
 * Each tile reads its own entry, so a change redraws only that tile. `now` moves on every
 * minute, for ages and for what counts as today.
 */
export function createLive(api: Api) {
  const [tiles, setTiles] = createSignal<ReadonlyMap<string, TileData>>(new Map());
  const [now, setNow] = createSignal(Date.now());

  onSettled(() => {
    let stream: AsyncIteratorObject<TileData, unknown, void> | undefined;
    // The one attempt that owns the stream. Closing clears it, so a late answer is let go.
    let current: object | undefined;
    let tries = 0;
    let wanted = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    let ticker: ReturnType<typeof setInterval> | undefined;

    async function open() {
      if (current || !wanted) return;
      const me = {};
      current = me;
      clearTimeout(retryTimer);
      try {
        const s = await api.live.watch();
        if (current !== me) return void s.return?.().catch(() => {});
        stream = s;
        for await (const tile of s) {
          tries = 0;
          setTiles((all) => new Map(all).set(tile.id, tile));
        }
      } catch {
        // A dropped connection; it opens again below.
      }
      if (current !== me) return;
      current = undefined;
      stream = undefined;
      if (wanted) retryTimer = setTimeout(open, RETRY_MS[Math.min(tries++, RETRY_MS.length - 1)]);
    }

    function close() {
      clearTimeout(retryTimer);
      current = undefined;
      const s = stream;
      stream = undefined;
      void s?.return?.().catch(() => {});
    }

    function follow() {
      clearTimeout(hideTimer);
      clearInterval(ticker);
      if (document.visibilityState === 'visible') {
        wanted = true;
        setNow(Date.now());
        ticker = setInterval(() => setNow(Date.now()), MINUTE);
        void open();
      } else {
        hideTimer = setTimeout(() => {
          wanted = false;
          close();
        }, HIDDEN_MS);
      }
    }

    follow();
    document.addEventListener('visibilitychange', follow);
    return () => {
      document.removeEventListener('visibilitychange', follow);
      clearTimeout(hideTimer);
      clearInterval(ticker);
      wanted = false;
      close();
    };
  });

  return {
    /** A tile's latest data, or undefined before the stream has sent any. */
    of: (id: string): TileData | undefined => tiles().get(id),
    now,
  };
}
