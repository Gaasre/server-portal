import type { Widget } from '@server-portal/contract';
import { partOf, type Which } from '../../widgets/registry.ts';

/** The widgets whose words hold the query, in board order. An empty query matches nothing. */
export function matching(widgets: readonly Widget[], query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return widgets.filter((w) => partOf(w.kind).words(w.settings).toLowerCase().includes(q));
}

/** The link Enter opens on a widget: the one asked for, or the other when it has only that. */
export function aimOf(widget: Widget, want: Which): Which | undefined {
  const links = partOf(widget.kind).links(widget.settings);
  const other = want === 'home' ? 'internet' : 'home';
  return links[want] ? want : links[other] ? other : undefined;
}

export function linkOf(widget: Widget, which: Which) {
  return partOf(widget.kind).links(widget.settings)[which];
}
