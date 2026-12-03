import type { TrueNasPool, TrueNasViews } from '@server-portal/contract';
import { For, Match, Show, Switch } from 'solid-js';
import { Dial, Mark, Stat, Stats, Trace } from '../kit/kit.tsx';
import type { IntegrationWebPart, ViewPart, ViewProps } from '../registry.ts';
import styles from './truenas.module.css';

type Server = TrueNasViews['server'];

const pct = (share: number | null) => (share === null ? null : Math.round(share * 100));
/** How full a temperature draws its disc: from 20 to 90 °C. */
const heat = (t: number) => Math.min(1, Math.max(0, (t - 20) / 70));

/** "6.1 of 14.5 TB", "310 of 930 GB". */
function space(p: TrueNasPool) {
  const tb = p.size >= 1e12;
  const n = (b: number) => {
    const v = b / (tb ? 1e12 : 1e9);
    return v < 100 ? String(Math.round(v * 10) / 10) : String(Math.round(v));
  };
  return `${n(p.used)} of ${n(p.size)} ${tb ? 'TB' : 'GB'}`;
}

/** "12 days", "1 day", "5 h", "40 min". */
function uptime(seconds: number) {
  const days = Math.floor(seconds / 86_400);
  if (days) return days === 1 ? '1 day' : `${days} days`;
  const hours = Math.floor(seconds / 3600);
  return hours ? `${hours} h` : `${Math.max(1, Math.floor(seconds / 60))} min`;
}

const share = (p: TrueNasPool) => (p.size ? p.used / p.size : 0);

/** A server without a temperature sensor, such as a virtual machine, shows no Temp once readings come. */
const hasTemp = (d: Server) => d.temp !== null || d.cpu === null;

/** CPU, memory and temperature, each a disc whose edge follows its reading. */
const Readings = (props: { data: Server }) => (
  <>
    <Stat glyph="cpu" value={pct(props.data.cpu)} unit="%" word="CPU" share={props.data.cpu} />
    <Stat glyph="memory" value={pct(props.data.memory)} unit="%" word="Memory" share={props.data.memory} />
    <Show when={hasTemp(props.data)}>
      <Stat
        glyph="temp"
        value={props.data.temp === null ? null : Math.round(props.data.temp)}
        unit="°C"
        word="Temp"
        share={props.data.temp === null ? null : heat(props.data.temp)}
      />
    </Show>
  </>
);

const server: ViewPart<Server> = {
  label: 'Server',
  badge: (d) =>
    d.alertCount
      ? {
          kind: 'bell',
          count: d.alertCount,
          label: d.alertCount === 1 ? '1 active alert' : `${d.alertCount} active alerts`,
        }
      : null,
  line: (d) =>
    [
      d.cpu !== null && `CPU ${pct(d.cpu)}%`,
      d.memory !== null && `Memory ${pct(d.memory)}%`,
      d.temp !== null && `${Math.round(d.temp)} °C`,
    ]
      .filter(Boolean)
      .join(' · ') || 'Waiting for readings',
  Body(props: ViewProps<Server>) {
    return (
      <Switch>
        <Match when={props.size === 'wide'}>
          <Stats>
            <Readings data={props.data} />
          </Stats>
        </Match>
        <Match when={props.size === 'tall'}>
          <Stats stack>
            <Readings data={props.data} />
            <For each={props.data.pools} keyed={(p) => p.name}>
              {(p) => (
                <Stat
                  glyph="disk"
                  value={p().name}
                  word={space(p())}
                  share={share(p())}
                  mark={p().healthy ? 'done' : 'waits'}
                />
              )}
            </For>
          </Stats>
        </Match>
        <Match when={props.size === 'large'}>
          <div class={styles.server}>
            <div>
              <Stats>
                <Readings data={props.data} />
              </Stats>
              <Show when={props.data.history}>
                {(h) => (
                  <div class={styles.traces}>
                    <Trace values={h().cpu} />
                    <Trace values={h().memory} />
                    <Show when={hasTemp(props.data)}>
                      <Trace values={h().temp.map(heat)} />
                    </Show>
                  </div>
                )}
              </Show>
            </div>
            <ul class={styles.pools}>
              <For each={props.data.pools} keyed={(p) => p.name}>
                {(p) => (
                  <li>
                    <Dial share={share(p())} value={String(Math.round(share(p()) * 100))} unit="%" />
                    <span class={styles.pool}>
                      <span class={styles.poolName}>
                        <b>{p().name}</b>
                        <Mark kind={p().healthy ? 'done' : 'waits'} />
                        <span class="sr-only">{p().healthy ? 'Healthy' : p().status}</span>
                      </span>
                      <span class={styles.quiet}>{space(p())}</span>
                    </span>
                  </li>
                )}
              </For>
            </ul>
            <div class={styles.end}>
              <Show when={props.data.alerts.length}>
                <ul class={styles.alerts}>
                  <For each={props.data.alerts}>
                    {(a) => (
                      <li>
                        <Mark kind="waits" />
                        <span>{a.text}</span>
                      </li>
                    )}
                  </For>
                </ul>
              </Show>
              <p class={styles.foot}>
                <Show when={props.data.updates}>
                  {(n) => (
                    <>
                      <b>{n()}</b> app {n() === 1 ? 'update' : 'updates'} waiting
                    </>
                  )}
                </Show>
                <Show when={props.data.updates && props.data.uptime}>
                  <i aria-hidden="true">·</i>
                </Show>
                <Show when={props.data.uptime}>
                  {(s) => (
                    <>
                      Up <b>{uptime(s())}</b>
                    </>
                  )}
                </Show>
              </p>
            </div>
          </div>
        </Match>
      </Switch>
    );
  },
};

export const truenas: IntegrationWebPart = {
  name: 'TrueNAS',
  guess: /truenas/i,
  keyHint:
    'In TrueNAS, under your user menu, API Keys. A read-only admin user’s key is enough on 25.04 and later.',
  views: { server },
};
