import { createORPCClient } from '@orpc/client';
import { RPCLink } from '@orpc/client/fetch';
import { SimpleCsrfProtectionLinkPlugin } from '@orpc/client/plugins';
import type { ContractRouterClient } from '@orpc/contract';
import type { Contract } from '@server-portal/contract';
import { createContext } from 'solid-js';

/** The typed API. Every feature reaches the server through this, and tests hand in a fake. */
export type Api = ContractRouterClient<Contract>;

export function createApi(origin = location.origin): Api {
  return createORPCClient(
    new RPCLink({ url: `${origin}/rpc`, plugins: [new SimpleCsrfProtectionLinkPlugin()] }),
  );
}

export const ApiContext = createContext<Api>();
