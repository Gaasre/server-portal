import styles from './logo.module.css';

export type LogoProps = {
  /** Assemble when it first appears. */
  play?: boolean;
  /** The loading state: the small tile and the light keep trading places. */
  busy?: boolean;
  class?: string;
};

/**
 * The mark: two tiles and a status light on a 24 grid. The light is drawn before the small tile,
 * so the tile passes in front of it when the two trade places. Any ancestor with
 * `data-logo-hover` makes them trade places while it is pointed at.
 */
export function Logo(props: LogoProps) {
  return (
    <svg
      class={[styles.lg, props.class, { [styles.play]: props.play, [styles.busy]: props.busy }]}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <rect class={styles.a} x="3" y="3" width="8" height="18" rx="2.5" />
      <g class={styles.c}>
        <circle class={styles.ring} cx="17" cy="17" r="3" />
        <circle class={styles.dot} cx="17" cy="17" r="3" />
      </g>
      <rect class={styles.b} x="13" y="3" width="8" height="8" rx="2.5" />
    </svg>
  );
}
