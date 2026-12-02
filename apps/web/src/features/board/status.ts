import type { Status } from '@server-portal/contract';
import { createSignal, onSettled } from 'solid-js';
import type { Api } from '../../api.ts';

const EVERY_MS = 60_000;
// A check gives up after 5 seconds, so one look soon after and one after that covers it.
const SOON_MS = [1000, 6000];

/** The status of every tile. Asks the server once a minute while the tab is visible, and right away when it comes back. */
export function createStatuses(api: Api) {
  const [statuses, setStatuses] = createSignal<ReadonlyMap<string, Status>>(new Map());

  const load = async () => {
    try {
      const list = await api.status.list();
      setStatuses(new Map(list.map((s) => [s.id, s.status])));
    } catch {
      // Keep the dots as they are; the next tick asks again.
    }
  };

  onSettled(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const follow = () => {
      clearInterval(timer);
      timer = undefined;
      if (document.visibilityState !== 'visible') return;
      void load();
      timer = setInterval(load, EVERY_MS);
    };
    follow();
    document.addEventListener('visibilitychange', follow);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', follow);
    };
  });

  return {
    /** Undefined until the server has checked that widget. */
    of: (id: string): Status | undefined => statuses().get(id),
    /** Asks again shortly after a widget is saved, once the server has had time to check it. */
    soon: () => {
      for (const ms of SOON_MS) setTimeout(load, ms);
    },
  };
}
