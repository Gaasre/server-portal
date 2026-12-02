import { system } from './system.ts';

export * from './system.ts';

export const contract = {
  system,
};

export type Contract = typeof contract;
