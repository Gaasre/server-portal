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

/** A failed reply as a typed problem: a refused key, an error at the app, or something else. */
function problemOf(path: string, status: number, own?: boolean) {
  if (status === 401 || status === 403) return new AppProblem('refused');
  if (status >= 500) return new AppProblem('failed', `${path} answered ${status}`);
  return new AppProblem(own ? 'notThisApp' : 'unexpected', `${path} answered ${status}`);
}

/**
 * Calls one app's JSON API with its key, parses each reply and turns every failure into a
 * typed problem. `call.image(path)` fetches an image the app serves, such as a poster.
 */
export function restApi(o: { http: AppHttp; url: string; headers: Record<string, string> }) {
  const call = async <S extends z.ZodType>(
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
    if (status < 200 || status >= 300) throw problemOf(path, status, opts.own);
    const parsed = schema.safeParse(json);
    if (parsed.success) return parsed.data;
    throw new AppProblem(opts.own ? 'notThisApp' : 'unexpected', `${path} answered in an unknown shape`);
  };
  /** An image at `path`, which may carry its own query, such as `Items/1/Images/Primary?fillWidth=185`. */
  const image = async (path: string) => {
    const [bare = '', query] = path.split('?', 2);
    const url = under(o.url, bare) + (query ? `?${query}` : '');
    const { status, bytes } = await o.http({ url, headers: o.headers, bytes: true });
    if (status < 200 || status >= 300 || !bytes) throw problemOf(bare, status);
    return bytes;
  };
  return Object.assign(call, { image });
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
