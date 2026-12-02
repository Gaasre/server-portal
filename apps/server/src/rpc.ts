import { implement } from '@orpc/server';
import type { ResponseHeadersPluginContext } from '@orpc/server/plugins';
import { contract } from '@server-portal/contract';

/** What every procedure gets: the request headers, a place for response headers, and whether it came over HTTPS. */
export type BaseContext = ResponseHeadersPluginContext & {
  headers: Headers;
  https: boolean;
};

export const os = implement(contract).$context<BaseContext>();
