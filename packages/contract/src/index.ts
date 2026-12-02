import { me, members, setup } from './accounts.ts';
import { board, widgets } from './board.ts';
import { status } from './status.ts';
import { system } from './system.ts';

export * from './accounts.ts';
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
  status,
};

export type Contract = typeof contract;
