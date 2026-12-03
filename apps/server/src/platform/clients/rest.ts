import { z } from 'zod';
import { type AppHttp, AppProblem } from '../app-http.ts';

/** What every client is built from: the adapter, the app's address and its API key. */
export type ClientOptions = { http: AppHttp; url: string; key: string };

type Query = Record<string, string | number | boolean | undefined>;

/** The address of `path` under the app's address, which may carry a base path such as `/sonarr`. */
export function under(base: string, path: string, query: Query = {}) {
  const url = new URL(base);
  url.pathname = `${url.pathname.replace(/\/+$/, '')}/${path}`;
  url.search = '';
  url.hash = '';
  for (const [k, v] of Object.entries(query)) if (v !== undefined) url.searchParams.set(k, String(v));
  return url.toString();
}

type CallOptions = {
  query?: Query;
  method?: 'GET' | 'POST';
  body?: unknown;
  /**
   * Marks the app's own status call. There, a reply that does not look like the app
   * (a 404, a redirect, a page that is not JSON) means the address is not that app.
   */
  own?: boolean;
};

/** Calls one app's JSON API with its key, parses each reply and turns every failure into a typed problem. */
export function restApi(o: { http: AppHttp; url: string; headers: Record<string, string> }) {
  return async <S extends z.ZodType>(
    path: string,
    schema: S,
    opts: CallOptions = {},
  ): Promise<z.output<S>> => {
    const { status, json } = await o.http({
      url: under(o.url, path, opts.query),
      method: opts.method,
      headers: o.headers,
      body: opts.body,
    });
    if (status === 401 || status === 403) throw new AppProblem('refused');
    if (status >= 500) throw new AppProblem('failed', `${path} answered ${status}`);
    const parsed = status >= 200 && status < 300 ? schema.safeParse(json) : undefined;
    if (parsed?.success) return parsed.data;
    const reason = parsed ? `${path} answered in an unknown shape` : `${path} answered ${status}`;
    throw new AppProblem(opts.own ? 'notThisApp' : 'unexpected', reason);
  };
}

/** An ISO date and time, as milliseconds since 1970. */
export const time = z.string().transform((s, ctx) => {
  const ms = Date.parse(s);
  if (Number.isNaN(ms)) {
    ctx.addIssue({ code: 'custom', message: 'Not a date' });
    return z.NEVER;
  }
  return ms;
});

/** A date that may be missing, as milliseconds or null. */
export const maybeTime = time.nullish().transform((t) => t ?? null);

/** Text that may be missing, as a string or null. */
export const maybeText = z
  .string()
  .nullish()
  .transform((s) => s || null);

/** Text that may be missing, as a string that may be empty. */
export const text = z
  .string()
  .nullish()
  .transform((s) => s ?? '');
