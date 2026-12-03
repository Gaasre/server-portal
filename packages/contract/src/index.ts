import { me, members, setup } from './accounts.ts';
import { board, widgets } from './board.ts';
import { icons } from './icons.ts';
import { live } from './live.ts';
import { status } from './status.ts';
import { system } from './system.ts';

export * from './accounts.ts';
export * from './icons.ts';
export * from './integrations/index.ts';
export * from './live.ts';
export * from './status.ts';
export * from './system.ts';
export * from './widgets/index.ts';

export const contract = {
  system,
  setup,
  me,
  members,
  board,
  widgets,
  icons,
  status,
  live,
};

export type Contract = typeof contract;
