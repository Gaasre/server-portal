import { me, members, setup } from './accounts.ts';
import { system } from './system.ts';

export * from './accounts.ts';
export * from './system.ts';

export const contract = {
  system,
  setup,
  me,
  members,
};

export type Contract = typeof contract;
