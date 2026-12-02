/** Sends one GET to an address and returns the reply's status code, or null when nothing answered in time. */
export type HttpProbe = (url: string) => Promise<number | null>;

/**
 * The real probe. It does not follow redirects, accepts self-signed certificates,
 * gives up after the timeout and never reads the body.
 */
export function createHttpProbe(timeoutMs = 5000): HttpProbe {
  return async (url) => {
    try {
      const res = await fetch(url, {
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
        tls: { rejectUnauthorized: false },
      });
      await res.body?.cancel();
      return res.status;
    } catch {
      return null;
    }
  };
}
