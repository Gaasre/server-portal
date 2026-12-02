import { oc } from '@orpc/contract';
import { z } from 'zod';
import { NewWidget, Size, Widget, WidgetSettings } from './widgets/index.ts';

const ById = z.object({ id: z.string() });

export const board = {
  /** The board in order. Everyone signed in can read it. */
  get: oc.output(z.object({ widgets: z.array(Widget) })),
};

/** Changes to the board. Only the admin can make them. */
export const widgets = {
  create: oc.input(NewWidget).output(Widget),
  update: oc.input(WidgetSettings).output(Widget),
  resize: oc.input(ById.extend({ size: Size })).output(Widget),
  /** Moves a widget to a place in the board's order, counted from 0. */
  move: oc.input(ById.extend({ to: z.number().int().min(0) })),
  /** Takes a widget off the board. It can be restored for an hour. */
  remove: oc.input(ById),
  restore: oc.input(ById).output(Widget),
};
