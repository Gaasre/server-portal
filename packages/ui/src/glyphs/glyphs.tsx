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

const SIZE_RECTS = {
  small: { x: 7.5, y: 7.5, w: 9, h: 9 },
  wide: { x: 2, y: 7.5, w: 20, h: 9 },
  tall: { x: 7.5, y: 2, w: 9, h: 20 },
  large: { x: 2, y: 2, w: 20, h: 20 },
};

/** A tile's size drawn as its shape: a square, a wide or tall bar, or a big square. */
export const SizeGlyph = (props: GlyphProps & { size: keyof typeof SIZE_RECTS }) => (
  <svg class={[styles.glyph, props.class]} viewBox="0 0 24 24" aria-hidden="true">
    <rect
      x={SIZE_RECTS[props.size].x}
      y={SIZE_RECTS[props.size].y}
      width={SIZE_RECTS[props.size].w}
      height={SIZE_RECTS[props.size].h}
      rx="2.5"
      fill="currentColor"
    />
  </svg>
);
