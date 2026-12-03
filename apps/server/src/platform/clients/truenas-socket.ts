/** An open WebSocket, as the TrueNAS client needs it. */
export type SocketLink = { send(text: string): void; close(): void };

/** What an open socket reports: each text message, and its closing. */
export type SocketEvents = { message(text: string): void; closed(): void };

/**
 * Opens a WebSocket to `url` and resolves once it is open, or rejects when it cannot
 * open in time. Tests hand in a fake that answers in either TrueNAS dialect.
 */
export type TrueNasSocket = (url: string, on: SocketEvents) => Promise<SocketLink>;

/** The real socket: Bun's built-in WebSocket, accepting self-signed certificates. */
export function createTrueNasSocket(timeoutMs = 10_000): TrueNasSocket {
  return (url, on) =>
    new Promise((resolve, reject) => {
      const ws = new WebSocket(url, { tls: { rejectUnauthorized: false } });
      let open = false;
      const timer = setTimeout(() => {
        ws.close();
        reject(new Error('The socket did not open in time'));
      }, timeoutMs);
      ws.onopen = () => {
        open = true;
        clearTimeout(timer);
        resolve({ send: (text) => ws.send(text), close: () => ws.close() });
      };
      ws.onmessage = (e) => {
        if (typeof e.data === 'string') on.message(e.data);
      };
      ws.onclose = () => {
        clearTimeout(timer);
        if (open) on.closed();
        else reject(new Error('The socket closed before it opened'));
      };
    });
}
