import type { Account } from '@server-portal/contract';
import { createContext } from 'solid-js';
import type { Api } from './api.ts';

export type SessionState = { kind: 'setup' } | { kind: 'out' } | { kind: 'in'; account: Account };

/** Where the visitor stands: the portal needs setting up, they are signed out, or signed in as someone. */
export async function loadSession(api: Api): Promise<SessionState> {
  const { needed } = await api.setup.status();
  if (needed) return { kind: 'setup' };
  try {
    return { kind: 'in', account: await api.me.get() };
  } catch (err) {
    if ((err as { code?: string }).code === 'UNAUTHORIZED') return { kind: 'out' };
    throw err;
  }
}

export const SessionContext = createContext<{ state: () => SessionState; reload: () => void }>();
