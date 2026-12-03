import type { NewWidget, Size, WidgetSettings } from '@server-portal/contract';
import { action, createOptimisticStore, refresh } from 'solid-js';
import type { Api } from '../../api.ts';

/**
 * The board as the server has it, with each change shown at once. A change the server refuses
 * falls back to what it had, and the caller says why. `onSaved` hears about every widget that is
 * added, changed or restored.
 */
export function createBoardState(api: Api, hooks: { onSaved?: () => void } = {}) {
  const [board, setBoard] = createOptimisticStore(() => api.board.get(), null, { key: 'id' });
  const find = (id: string) => board.widgets.find((w) => w.id === id);

  const create = action(async function* (input: NewWidget) {
    const made = await api.widgets.create(input);
    hooks.onSaved?.();
    yield;
    refresh(board);
    return made;
  });

  const update = action(async function* (input: WidgetSettings) {
    setBoard((b) => {
      const w = b.widgets.find((x) => x.id === input.id);
      if (w) w.settings = input.settings;
    });
    const saved = await api.widgets.update(input);
    hooks.onSaved?.();
    yield;
    refresh(board);
    return saved;
  });

  const resize = action(async function* (id: string, size: Size) {
    setBoard((b) => {
      const w = b.widgets.find((x) => x.id === id);
      if (w) w.size = size;
    });
    await api.widgets.resize({ id, size });
    yield;
    refresh(board);
  });

  const move = action(async function* (id: string, to: number) {
    setBoard((b) => {
      const from = b.widgets.findIndex((x) => x.id === id);
      if (from < 0) return;
      const [w] = b.widgets.splice(from, 1);
      if (w) b.widgets.splice(to, 0, w);
    });
    await api.widgets.move({ id, to });
    yield;
    refresh(board);
  });

  const remove = action(async function* (id: string) {
    setBoard((b) => {
      const at = b.widgets.findIndex((x) => x.id === id);
      if (at >= 0) b.widgets.splice(at, 1);
    });
    await api.widgets.remove({ id });
    yield;
    refresh(board);
  });

  const restore = action(async function* (id: string) {
    await api.widgets.restore({ id });
    hooks.onSaved?.();
    yield;
    refresh(board);
  });

  return { board, find, create, update, resize, move, remove, restore };
}

export type BoardState = ReturnType<typeof createBoardState>;
