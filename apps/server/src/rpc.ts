import { implement } from '@orpc/server';
import { contract } from '@server-portal/contract';

/** What every procedure gets: the request headers. Later middleware adds the signed-in account. */
export type BaseContext = {
  headers: Headers;
};

export const os = implement(contract).$context<BaseContext>();
