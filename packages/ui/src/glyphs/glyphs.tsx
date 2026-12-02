import type { JSX } from '@solidjs/web';
import styles from './glyphs.module.css';

type GlyphProps = { class?: string };

const Svg = (props: GlyphProps & { children: JSX.Element; width?: number; extra?: string }) => (
  <svg
    class={[styles.glyph, props.extra, props.class]}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width={props.width ?? 1.8}
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {props.children}
  </svg>
);

/** The home link. Its door redraws when pointed at. */
export const HouseGlyph = (props: GlyphProps) => (
  <Svg class={props.class}>
    <g class={styles.house}>
      <path d="M14.4 20H19a1 1 0 0 0 1-1v-8.4L12 4l-8 6.6V19a1 1 0 0 0 1 1h4.6" />
      <path class={styles.door} pathLength="1" d="M9.6 20v-5.4h4.8V20" />
    </g>
  </Svg>
);

/** The internet link. Its meridian turns once when pointed at. */
export const GlobeGlyph = (props: GlyphProps) => (
  <Svg class={props.class}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M3.5 12h17" />
    <path
      class={styles.meridian}
      d="M12 3.5c2.5 2.4 3.8 5.2 3.8 8.5s-1.3 6.1-3.8 8.5c-2.5-2.4-3.8-5.2-3.8-8.5s1.3-6.1 3.8-8.5z"
    />
  </Svg>
);

export const PlusGlyph = (props: GlyphProps) => (
  <Svg class={props.class}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);

export const MinusGlyph = (props: GlyphProps) => (
  <Svg class={props.class} width={2.2}>
    <path d="M6 12h12" />
  </Svg>
);

export const CloseGlyph = (props: GlyphProps) => (
  <Svg class={props.class}>
    <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />
  </Svg>
);

/** A tick that draws itself when its parent has data-on. */
export const CheckGlyph = (props: GlyphProps) => (
  <Svg class={props.class} extra={styles.check} width={2.4}>
    <path pathLength="1" d="m5.5 12.6 4.3 4.3 8.7-9.6" />
  </Svg>
);

export const SearchGlyph = (props: GlyphProps) => (
  <Svg class={props.class}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4 4" />
  </Svg>
);

export const ChevronGlyph = (props: GlyphProps & { back?: boolean }) => (
  <Svg class={props.class}>
    <path d={props.back ? 'm14.5 6-6 6 6 6' : 'm9.5 6 6 6-6 6'} />
  </Svg>
);
