import type { JSX } from '@solidjs/web';
import { createMemo, createSignal, For, flush, onSettled, Show } from 'solid-js';
import styles from './sortable.module.css';

export type GridSize = 'small' | 'wide' | 'tall' | 'large';

export type SortableGridProps<T> = {
  items: readonly T[];
  idOf: (item: T) => string;
  sizeOf: (item: T) => GridSize;
  /** What to call an item when telling a screen reader where it went. */
  nameOf: (item: T) => string;
  /** In edit mode items can be dragged, resized from their corner and moved with the arrow keys. */
  editing: boolean;
  onMove: (id: string, to: number) => void;
  onResize: (id: string, size: GridSize) => void;
  /** A long press on a touch screen outside edit mode. Edit mode should start; the item lifts at once. */
  onLongPress?: () => void;
  label: string;
  class?: string;
  /** Shown after the items, such as an Add tile. It is not sortable. */
  after?: JSX.Element;
  /** Draws an item at the size it shows, which changes live while its corner is pulled. */
  children: (item: T, size: () => GridSize) => JSX.Element;
};

const HOLD_TO_LIFT_MS = 170;
const LONG_PRESS_MS = 400;
const SWAP_COOLDOWN_MS = 150;
const EDGE = 70;

type Press = {
  id: string;
  el: HTMLElement;
  x: number;
  y: number;
  pointer: number;
  mouse: boolean;
  timer?: number;
};
type Drag = {
  id: string;
  el: HTMLElement;
  ghost: HTMLElement;
  ox: number;
  oy: number;
  x: number;
  y: number;
  last?: Element;
  cool: number;
  /** A pointer move came during the cooldown, so the place is checked again once it ends. */
  late?: boolean;
};
type Resize = {
  id: string;
  el: HTMLElement;
  band: HTMLElement;
  x: number;
  y: number;
  w: number;
  h: number;
  cell: number;
  gap: number;
  left: number;
  top: number;
  size: GridSize;
};

const token = (name: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A grid of square cells that sorts like a phone's home screen. Press and drag an item to move it
 * while the others glide out of its way, pull its corner to snap it to one of four sizes, or use
 * the arrow keys. Each change is reported once, when it lands.
 */
export function SortableGrid<T>(props: SortableGridProps<T>) {
  let grid: HTMLOListElement | undefined;
  const [preview, setPreview] = createSignal<string[]>();
  const [sizing, setSizing] = createSignal<{ id: string; size: GridSize }>();
  const [said, setSaid] = createSignal('');

  const ids = () => props.items.map(props.idOf);
  const order = createMemo(() => {
    const p = preview();
    if (!p) return props.items;
    const byId = new Map(props.items.map((item) => [props.idOf(item), item]));
    return p.flatMap((id) => (byId.has(id) ? [byId.get(id) as T] : []));
  });
  const sizeShown = (item: T) => {
    const s = sizing();
    return s && s.id === props.idOf(item) ? s.size : props.sizeOf(item);
  };

  let press: Press | undefined;
  let drag: Drag | undefined;
  let resize: Resize | undefined;
  let layer: HTMLElement | undefined;
  let frame = 0;
  let swallowClick = false;

  /** Moves things, then lets every item glide from where it was to where it now is. */
  function glide(change: () => void) {
    if (!grid || calm()) {
      change();
      flush();
      return;
    }
    const before = new Map<Element, DOMRect>();
    for (const el of grid.children) before.set(el, el.getBoundingClientRect());
    change();
    flush();
    const duration = Number.parseFloat(token('--dur-glide', '420ms'));
    const easing = token('--ease', 'ease');
    for (const el of grid.children) {
      const a = before.get(el);
      if (!a || el === drag?.el) continue;
      const b = el.getBoundingClientRect();
      const dx = a.left - b.left;
      const dy = a.top - b.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration, easing });
    }
  }

  const moved = (list: string[], id: string, to: number) => {
    const next = list.filter((x) => x !== id);
    next.splice(Math.max(0, Math.min(to, next.length)), 0, id);
    return next;
  };

  const itemOf = (target: EventTarget | null) =>
    (target instanceof Element ? target.closest<HTMLElement>('[data-sortable-id]') : null) ?? undefined;

  function overlay() {
    layer ??= document.body.appendChild(
      Object.assign(document.createElement('div'), { className: styles.layer }),
    );
    return layer;
  }

  function settle() {
    swallowClick = true;
    setTimeout(() => {
      swallowClick = false;
    }, 350);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
  }

  function onPointerDown(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as Element;
    const el = itemOf(target);
    if (!el || !grid?.contains(el) || target.closest('[data-sortable-ignore]')) return;
    const id = el.dataset.sortableId as string;
    if (props.editing && target.closest('[data-sortable-grip]')) {
      e.preventDefault();
      startResize(e, el, id);
    } else {
      const mouse = e.pointerType === 'mouse';
      if (!props.editing && (mouse || !props.onLongPress)) return;
      press = { id, el, x: e.clientX, y: e.clientY, pointer: e.pointerId, mouse };
      if (!mouse) {
        press.timer = window.setTimeout(
          () => {
            if (!props.editing) {
              props.onLongPress?.();
              navigator.vibrate?.(8);
            }
            lift();
          },
          props.editing ? HOLD_TO_LIFT_MS : LONG_PRESS_MS,
        );
      }
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  function onMove(e: PointerEvent) {
    if (resize) return sizeTo(e);
    if (drag) {
      drag.x = e.clientX;
      drag.y = e.clientY;
      place();
      hit();
      return;
    }
    if (!press || e.pointerId !== press.pointer) return;
    const d = Math.hypot(e.clientX - press.x, e.clientY - press.y);
    if (press.mouse && d > 5) lift();
    else if (!press.mouse && d > 9) {
      clearTimeout(press.timer);
      press = undefined;
    }
  }

  function onUp() {
    if (press) clearTimeout(press.timer);
    press = undefined;
    if (resize) endResize();
    else if (drag) drop();
    else window.removeEventListener('pointermove', onMove);
  }

  function lift() {
    const p = press;
    press = undefined;
    if (!p?.el.isConnected) return;
    clearTimeout(p.timer);
    const r = p.el.getBoundingClientRect();
    const ghost = p.el.cloneNode(true) as HTMLElement;
    ghost.removeAttribute('data-sortable-id');
    ghost.classList.add(styles.ghost);
    ghost.style.width = `${r.width}px`;
    ghost.style.height = `${r.height}px`;
    overlay().append(ghost);
    drag = { id: p.id, el: p.el, ghost, ox: p.x - r.left, oy: p.y - r.top, x: p.x, y: p.y, cool: 0 };
    p.el.dataset.slot = '';
    grid?.setAttribute('data-dragging', '');
    setPreview(ids());
    place();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  }

  function place() {
    if (drag) drag.ghost.style.transform = `translate(${drag.x - drag.ox}px, ${drag.y - drag.oy}px)`;
  }

  /** The item under the pointer marks the drop place. */
  function hit() {
    if (!drag) return;
    const now = performance.now();
    drag.late = now < drag.cool;
    if (drag.late) return;
    const under = document.elementFromPoint(drag.x, drag.y);
    const target = under?.closest('[data-sortable-id], [data-sortable-after]');
    if (!target || !grid?.contains(target) || target === drag.el) {
      drag.last = undefined;
      return;
    }
    if (target === drag.last) return;
    const list = preview() ?? ids();
    const to = target.hasAttribute('data-sortable-after')
      ? list.length - 1
      : list.indexOf((target as HTMLElement).dataset.sortableId as string);
    if (to < 0) return;
    const id = drag.id;
    glide(() => setPreview(moved(list, id, to)));
    drag.last = target;
    drag.cool = now + SWAP_COOLDOWN_MS;
  }

  /** Each frame: scrolls the page while the pointer rests near its top or bottom edge. */
  function tick() {
    if (!drag) return;
    if (drag.late && performance.now() >= drag.cool) hit();
    let v = 0;
    if (drag.y < EDGE) v = -(1 - Math.max(0, drag.y) / EDGE);
    else if (drag.y > innerHeight - EDGE) v = 1 - Math.max(0, innerHeight - drag.y) / EDGE;
    if (v) {
      window.scrollBy(0, v * 13);
      hit();
    }
    frame = requestAnimationFrame(tick);
  }

  function drop() {
    const d = drag;
    if (!d) return;
    drag = undefined;
    cancelAnimationFrame(frame);
    settle();
    const list = preview() ?? ids();
    const to = list.indexOf(d.id);
    const from = ids().indexOf(d.id);
    const done = () => {
      d.ghost.remove();
      delete d.el.dataset.slot;
      grid?.removeAttribute('data-dragging');
    };
    // Both land together with the move, so the order never flickers back.
    setPreview(undefined);
    if (to !== from) {
      props.onMove(d.id, to);
      tell(d.id, to);
    }
    if (calm()) return done();
    const r = d.el.getBoundingClientRect();
    d.ghost.classList.add(styles.dropping);
    d.ghost.style.transform = `translate(${r.left}px, ${r.top}px)`;
    setTimeout(done, Number.parseFloat(token('--dur-base', '240ms')));
  }

  function startResize(e: PointerEvent, el: HTMLElement, id: string) {
    if (!grid) return;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(grid);
    const gap = Number.parseFloat(cs.columnGap) || 0;
    const cols = cs.gridTemplateColumns.split(' ').length;
    const cell = (grid.clientWidth - gap * (cols - 1)) / cols;
    const band = overlay().appendChild(
      Object.assign(document.createElement('div'), { className: styles.band }),
    );
    const item = props.items.find((i) => props.idOf(i) === id);
    resize = {
      id,
      el,
      band,
      x: e.clientX,
      y: e.clientY,
      w: r.width,
      h: r.height,
      cell,
      gap,
      left: r.left,
      top: r.top,
      size: item ? props.sizeOf(item) : 'small',
    };
    grid.setAttribute('data-dragging', '');
    sizeTo(e);
  }

  /** The corner snaps to whole cells: one or two wide, one or two tall. */
  function sizeTo(e: PointerEvent) {
    const z = resize;
    if (!z) return;
    const w = Math.max(z.cell * 0.6, z.w + e.clientX - z.x);
    const h = Math.max(z.cell * 0.6, z.h + e.clientY - z.y);
    const most = z.cell * 2 + z.gap + 24;
    z.band.style.transform = `translate(${z.left}px, ${z.top}px)`;
    z.band.style.width = `${Math.min(w, most)}px`;
    z.band.style.height = `${Math.min(h, most)}px`;
    const snap = (v: number) => Math.max(1, Math.min(2, Math.round((v + z.gap) / (z.cell + z.gap))));
    const across = snap(w);
    const down = snap(h);
    const size: GridSize = across === 2 ? (down === 2 ? 'large' : 'wide') : down === 2 ? 'tall' : 'small';
    const current = sizing()?.size ?? z.size;
    if (size !== current) glide(() => setSizing({ id: z.id, size }));
  }

  function endResize() {
    const z = resize;
    if (!z) return;
    resize = undefined;
    settle();
    z.band.remove();
    grid?.removeAttribute('data-dragging');
    const size = sizing()?.size;
    setSizing(undefined);
    if (size && size !== z.size) props.onResize(z.id, size);
  }

  function tell(id: string, to: number) {
    const item = props.items.find((i) => props.idOf(i) === id);
    if (item) setSaid(`${props.nameOf(item)}, place ${to + 1} of ${props.items.length}`);
  }

  /** In edit mode the arrow keys move the focused item one place. */
  function onKeyDown(e: KeyboardEvent) {
    if (!props.editing || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    const el = itemOf(e.target);
    if (!el || (e.target as Element).closest('input, textarea, [contenteditable]')) return;
    const id = el.dataset.sortableId as string;
    const list = ids();
    const from = list.indexOf(id);
    const to = from + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1);
    if (to < 0 || to >= list.length) return;
    e.preventDefault();
    const focused = document.activeElement as HTMLElement | null;
    glide(() => setPreview(moved(list, id, to)));
    if (focused && document.activeElement !== focused) focused.focus({ preventScroll: true });
    setPreview(undefined);
    props.onMove(id, to);
    tell(id, to);
  }

  function onClickCapture(e: MouseEvent) {
    if (!swallowClick) return;
    swallowClick = false;
    e.preventDefault();
    e.stopPropagation();
  }

  // A press held on a touch screen should lift the item, not open the browser's own menu.
  const onContextMenu = (e: Event) => {
    if (press || drag) e.preventDefault();
  };
  const onTouchMove = (e: TouchEvent) => {
    if (drag || resize) e.preventDefault();
  };

  onSettled(() => {
    grid?.addEventListener('touchmove', onTouchMove, { passive: false });
    grid?.addEventListener('click', onClickCapture, true);
    return () => {
      grid?.removeEventListener('touchmove', onTouchMove);
      grid?.removeEventListener('click', onClickCapture, true);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      cancelAnimationFrame(frame);
      layer?.remove();
    };
  });

  return (
    <>
      <ol
        ref={grid}
        class={[styles.grid, props.class]}
        aria-label={props.label}
        onPointerDown={onPointerDown}
        onKeyDown={onKeyDown}
        onContextMenu={onContextMenu}
      >
        <For each={order()}>
          {(item, i) => (
            <li
              class={styles.item}
              data-sortable-id={props.idOf(item)}
              data-size={sizeShown(item)}
              style={{ '--i': i() }}
            >
              {props.children(item, () => sizeShown(item))}
              <Show when={props.editing}>
                <span class={styles.grip} data-sortable-grip aria-hidden="true" />
              </Show>
            </li>
          )}
        </For>
        <Show when={props.after}>
          <li class={[styles.item, styles.after]} data-sortable-after>
            {props.after}
          </li>
        </Show>
      </ol>
      <div class="sr-only" aria-live="polite">
        {said()}
      </div>
    </>
  );
}
