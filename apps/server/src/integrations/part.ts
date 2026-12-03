import type { AppHttp } from '../platform/app-http.ts';
import type { TrueNasSocket } from '../platform/clients/truenas-socket.ts';

/** What every integration's clients are built from. Tests hand in fakes. */
export type ClientDeps = { http: AppHttp; socket: TrueNasSocket };

/** Where a connected tile's app answers, and its key. */
export type Target = { url: string; key: string };

/** The server half of an integration: what the server does for one kind of app. */
export type IntegrationServerPart = {
  /** Asks the app who it is with this key, and says what it found in one line, such as "Sonarr 4.0.11". */
  check(deps: ClientDeps, target: Target): Promise<string>;
};

/** A version without its build number: "v4.0.11.2680" becomes "4.0.11". */
export const short = (version: string) => version.replace(/^v/, '').split('.').slice(0, 3).join('.');
