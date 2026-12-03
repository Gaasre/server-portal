import type { ImmichViews } from '@server-portal/contract';
import { createSignal, Match, Show, Switch } from 'solid-js';
import { Gauge, Stat, Stats } from '../kit/kit.tsx';
import type { IntegrationWebPart, ViewPart, ViewProps } from '../registry.ts';
import styles from './immich.module.css';

type Library = ImmichViews['library'];

/** A size in bytes as a figure and its unit: "412" "GB", "1.2" "TB". */
function bytes(n: number) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let v = n;
  let i = 0;
  while (v >= 1000 && i < units.length - 1) {
    v /= 1000;
    i++;
  }
  return { value: String(v < 10 ? Math.round(v * 10) / 10 : Math.round(v)), unit: units[i] ?? 'B' };
}

const used = (d: Library) => bytes(d.used);
const of = (d: Library) => {
  const b = bytes(d.disk);
  return `of ${b.value} ${b.unit}`;
};
const share = (d: Library) => (d.disk ? Math.min(1, d.used / d.disk) : 0);
const line = (d: Library) =>
  `${d.photos.toLocaleString('en')} photos · ${d.videos.toLocaleString('en')} videos · ${used(d).value} ${used(d).unit}`;

const Counts = (props: { data: Library }) => (
  <>
    <Stat glyph="photo" value={props.data.photos} word="Photos" />
    <Stat glyph="video" value={props.data.videos} word="Videos" />
  </>
);

/** Space used leads as one large dial, with the two counts under it on Tall and beside it on Large. */
const Hero = (props: { data: Library; large: boolean }) => (
  <div class={[styles.hero, { [styles.side]: props.large }]}>
    <Gauge
      glyph="disk"
      share={share(props.data)}
      value={used(props.data).value}
      unit={used(props.data).unit}
      word={of(props.data)}
    />
    <Stats stack={!props.large} big={props.large}>
      <Counts data={props.data} />
    </Stats>
  </div>
);

/** One photo taken on this day in an earlier year, then how long ago and the library in a line. */
function OnThisDay(props: {
  photo: string;
  year: number | null;
  data: Library;
  now: number;
  onFail: () => void;
}) {
  const ago = () => {
    if (props.year === null) return '';
    const years = new Date(props.now).getFullYear() - props.year;
    return years === 1 ? '1 year ago' : `${years} years ago`;
  };
  return (
    <div class={styles.day}>
      <figure class={styles.photo}>
        <img
          src={props.photo}
          alt={props.year ? `A photo from this day in ${props.year}` : 'A photo from this day'}
          decoding="async"
          onError={() => props.onFail()}
        />
      </figure>
      <p class={styles.title}>
        On this day
        <Show when={ago()}>
          <span>{ago()}</span>
        </Show>
      </p>
      <p class={styles.line}>{line(props.data)}</p>
    </div>
  );
}

const library: ViewPart<Library> = {
  label: 'Library',
  badge: () => null,
  line,
  Body(props: ViewProps<Library>) {
    const [failed, setFailed] = createSignal(false);
    return (
      <Switch>
        <Match when={props.size === 'wide'}>
          <Stats>
            <Counts data={props.data} />
            <Stat
              glyph="disk"
              value={used(props.data).value}
              unit={used(props.data).unit}
              word={of(props.data)}
              share={share(props.data)}
            />
          </Stats>
        </Match>
        <Match when={props.size === 'large' && !failed() && props.data.onThisDay}>
          {(day) => (
            <OnThisDay
              photo={day().photo}
              year={day().year}
              data={props.data}
              now={props.now}
              onFail={() => setFailed(true)}
            />
          )}
        </Match>
        <Match when={props.size !== 'wide'}>
          <Hero data={props.data} large={props.size === 'large'} />
        </Match>
      </Switch>
    );
  },
};

export const immich: IntegrationWebPart = {
  name: 'Immich',
  guess: /immich/i,
  keyHint:
    'In Immich, under Account Settings, API Keys, as an admin. Server statistics and storage are enough, plus memories and assets for “On this day”.',
  switches: [{ option: 'onThisDay', label: 'Show an “On this day” photo on a Large tile' }],
  views: { library },
};
