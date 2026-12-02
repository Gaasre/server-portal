import { flush } from 'solid-js';
import styles from './sortable.module.css';

const token = (name: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
/** A duration token in milliseconds. */
export const ms = (name: string, fallback: number) => Number.parseFloat(token(name, '')) || fallback;

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let layer: HTMLElement | undefined;

/** A fixed layer over the page for things in flight: a held item, a resize outline, an item fading out. */
export function overlay() {
  if (!layer?.isConnected) {
    layer = document.body.appendChild(
      Object.assign(document.createElement('div'), { className: styles.layer }),
    );
  }
  return layer;
}

const shownBox = (el: Element) => {
  const r = el.getBoundingClientRect();
  return el.isConnected && r.width && r.height ? r : undefined;
};

/**
 * Runs a change, then lets the container's children glide from where they were to where they now
 * are. Children that appear fade in, and children that go away fade out where they stood.
 */
export function glide(container: Element | undefined, change: () => void, still?: Element) {
  if (!container || calm()) {
    change();
    flush();
    return;
  }
  const before = new Map<Element, DOMRect>();
  for (const el of container.children) {
    const r = shownBox(el);
    if (r) before.set(el, r);
  }
  change();
  flush();
  const duration = ms('--dur-glide', 420);
  const easing = token('--ease', 'ease');
  for (const [el, a] of before) if (!shownBox(el)) fadeOut(el, a, easing);
  for (const el of container.children) {
    const b = el === still ? undefined : shownBox(el);
    if (!b) continue;
    const a = before.get(el);
    if (!a) {
      // Its own arrival animation would start over with a delay, so this one replaces it.
      for (const an of el.getAnimations()) if (an instanceof CSSAnimation) an.finish();
      el.animate(
        [
          { opacity: 0, transform: 'scale(0.94)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration, easing },
      );
      continue;
    }
    const dx = a.left - b.left;
    const dy = a.top - b.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
    el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration, easing });
  }
}

/** A copy of the item fades and shrinks a little where it stood. */
function fadeOut(el: Element, at: DOMRect, easing: string) {
  if (at.bottom < 0 || at.top > innerHeight) return;
  const copy = el.cloneNode(true) as HTMLElement;
  copy.removeAttribute('data-sortable-id');
  copy.hidden = false;
  copy.classList.add(styles.gone);
  const place = `translate(${at.left}px, ${at.top}px)`;
  Object.assign(copy.style, { width: `${at.width}px`, height: `${at.height}px`, transform: place });
  overlay().append(copy);
  copy.animate(
    [
      { opacity: 1, transform: `${place} scale(1)` },
      { opacity: 0, transform: `${place} scale(0.9)` },
    ],
    { duration: ms('--dur-base', 240), easing, fill: 'forwards' },
  ).onfinish = () => copy.remove();
}
