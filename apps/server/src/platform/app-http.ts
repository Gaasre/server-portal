/** What can go wrong when the portal calls an app. */
export type AppProblemKind = 'unreachable' | 'refused' | 'notThisApp' | 'failed' | 'unexpected';

/**
 * A call to an app that did not work. It carries its kind and a short reason, never
 * the request or its headers, so a key cannot reach the log.
 */
export class AppProblem extends Error {
  constructor(
    readonly kind: AppProblemKind,
    reason?: string,
  ) {
    super(reason ? `${kind}: ${reason}` : kind);
    this.name = 'AppProblem';
  }
}

export type AppRequest = {
  url: string;
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  /** Sent as JSON. */
  body?: unknown;
  /** Reads the reply as bytes, for an image, instead of as JSON. */
  bytes?: boolean;
};

/**
 * The reply's status, and its body parsed as JSON, or undefined when it was empty or not
 * JSON. Asked for bytes, the body comes as `bytes` instead.
 */
export type AppReply = { status: number; json: unknown; bytes?: Uint8Array };

/** Sends one request to an app. Throws an `unreachable` problem when nothing answers in time. */
export type AppHttp = (req: AppRequest) => Promise<AppReply>;

/**
 * The real adapter. It does not follow redirects, because a redirect could carry the
 * key to another host. It accepts self-signed certificates, gives up after the timeout
 * and refuses a reply larger than `maxBytes`.
 */
export function createAppHttp({ timeoutMs = 10_000, maxBytes = 2 * 1024 * 1024 } = {}): AppHttp {
  return async (req) => {
    const signal = AbortSignal.timeout(timeoutMs);
    let res: Response;
    try {
      res = await fetch(req.url, {
        method: req.method ?? 'GET',
        headers: {
          accept: req.bytes ? 'image/*' : 'application/json',
          ...(req.body === undefined ? {} : { 'content-type': 'application/json' }),
          ...req.headers,
        },
        body: req.body === undefined ? undefined : JSON.stringify(req.body),
        redirect: 'manual',
        signal,
        tls: { rejectUnauthorized: false },
      });
    } catch {
      throw new AppProblem('unreachable');
    }
    const body = await readBody(res, maxBytes);
    if (req.bytes) return { status: res.status, json: undefined, bytes: body };
    return { status: res.status, json: parse(Buffer.from(body).toString('utf8')) };
  };
}

async function readBody(res: Response, maxBytes: number) {
  if (Number(res.headers.get('content-length')) > maxBytes) {
    await res.body?.cancel();
    throw new AppProblem('unexpected', 'reply too large');
  }
  if (!res.body) return new Uint8Array();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    let part: Awaited<ReturnType<typeof reader.read>>;
    try {
      part = await reader.read();
    } catch {
      // The timeout ran out while the body was still arriving.
      throw new AppProblem('unreachable');
    }
    if (part.done) break;
    size += part.value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new AppProblem('unexpected', 'reply too large');
    }
    chunks.push(part.value);
  }
  return new Uint8Array(Buffer.concat(chunks));
}

function parse(text: string): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
