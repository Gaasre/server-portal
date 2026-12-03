import type { OverseerrRequest, OverseerrViews, RequestStage } from '@server-portal/contract';
import { CheckGlyph, CloseGlyph } from '@server-portal/ui';
import { createSignal, For, Match, Show, Switch } from 'solid-js';
import { Mark, type MarkKind, Quiet, Row, Rows, Stat, Stats } from '../kit/kit.tsx';
import type { Act, IntegrationWebPart, ViewPart, ViewProps } from '../registry.ts';
import styles from './overseerr.module.css';

type Requests = OverseerrViews['requests'];

const STAGE: Record<RequestStage, { word: string; mark: MarkKind }> = {
  pending: { word: 'Pending', mark: 'waits' },
  declined: { word: 'Declined', mark: 'stopped' },
  failed: { word: 'Failed', mark: 'stopped' },
  processing: { word: 'Processing', mark: 'moves' },
  partial: { word: 'Partly available', mark: 'moves' },
  available: { word: 'Available', mark: 'done' },
};
const TYPE = { movie: 'Movie', tv: 'Series' };

/**
 * Approve and Decline on a pending request, for the admin. Once one is taken the buttons stay
 * still until the tile's next data moves the request on; if the app refuses, they come back.
 */
function Answer(props: { request: OverseerrRequest; act: Act; small?: boolean }) {
  const [busy, setBusy] = createSignal(false);
  async function answer(action: 'approve' | 'decline') {
    if (busy()) return;
    setBusy(true);
    try {
      await props.act(action, { id: props.request.id });
    } catch {
      setBusy(false);
    }
  }
  return (
    // data-on draws the tick in as the buttons appear.
    <span class={styles.answer} data-small={props.small ? '' : undefined}>
      <button
        type="button"
        class={styles.decline}
        aria-label={`Decline ${props.request.title}`}
        title="Decline"
        disabled={busy()}
        onClick={() => answer('decline')}
      >
        {props.small ? <CloseGlyph /> : 'Decline'}
      </button>
      <button
        type="button"
        class={styles.approve}
        data-on
        aria-label={`Approve ${props.request.title}`}
        title="Approve"
        disabled={busy()}
        onClick={() => answer('approve')}
      >
        {props.small ? <CheckGlyph /> : 'Approve'}
      </button>
    </span>
  );
}

const requests: ViewPart<Requests> = {
  label: 'Requests',
  badge: ({ counts: { pending: n } }) =>
    n ? { kind: 'wait', count: n, label: n === 1 ? '1 request waiting' : `${n} requests waiting` } : null,
  line: ({ counts: c }) => `${c.pending} pending · ${c.processing} processing · ${c.available} available`,
  Body(props: ViewProps<Requests>) {
    const answerable = (r: OverseerrRequest) => (r.stage === 'pending' ? props.act : undefined);
    return (
      <Switch fallback={<Quiet>No requests yet</Quiet>}>
        <Match when={props.size === 'wide'}>
          <Stats>
            <Stat
              glyph="wait"
              value={props.data.counts.pending}
              word="Pending"
              moving={props.data.counts.pending > 0}
            />
            <Stat
              glyph="turn"
              value={props.data.counts.processing}
              word="Processing"
              moving={props.data.counts.processing > 0}
            />
            <Stat glyph="done" value={props.data.counts.available} word="Available" />
          </Stats>
        </Match>
        <Match when={props.size === 'tall' && props.data.items.length}>
          <Rows airy>
            <For each={props.data.items} keyed={(r) => r.id}>
              {(r) => (
                <Row
                  title={r().title}
                  line={
                    <>
                      <Mark kind={STAGE[r().stage].mark} />
                      {answerable(r()) ? r().by : `${r().by} · ${STAGE[r().stage].word}`}
                    </>
                  }
                  end={
                    <Show when={answerable(r())}>{(act) => <Answer request={r()} act={act()} small />}</Show>
                  }
                />
              )}
            </For>
          </Rows>
        </Match>
        <Match when={props.size === 'large' && props.data.items.length}>
          <Rows>
            <For each={props.data.items} keyed={(r) => r.id}>
              {(r) => (
                <Row
                  poster={r().poster}
                  title={r().title}
                  line={`${TYPE[r().type]} · ${r().by}`}
                  end={
                    <Show
                      when={answerable(r())}
                      fallback={
                        <span class={styles.stage}>
                          <Mark kind={STAGE[r().stage].mark} />
                          {STAGE[r().stage].word}
                        </span>
                      }
                    >
                      {(act) => <Answer request={r()} act={act()} />}
                    </Show>
                  }
                />
              )}
            </For>
          </Rows>
        </Match>
      </Switch>
    );
  },
};

export const overseerr: IntegrationWebPart = {
  name: 'Overseerr',
  guess: /seerr/i,
  keyHint: 'In Overseerr, under Settings, General, API Key.',
  views: { requests },
};
