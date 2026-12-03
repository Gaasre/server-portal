import type { TrueNasSocket } from '../src/platform/clients/truenas-socket.ts';

type Dialect = 'jsonrpc' | 'legacy';

/**
 * A TrueNAS that never touches the network. It takes a socket only at its dialect's path,
 * logs in only with `key`, answers each method from `answers`, and sends `emit(fields)` as
 * a `reporting.realtime` event to a socket that subscribed.
 */
export function fakeTrueNas(o: { dialect: Dialect; key: string; answers: Record<string, unknown> }) {
  const state = {
    /** The paths sockets were opened at, in order. */
    opened: [] as string[],
    closed: 0,
    emit: (_fields: unknown) => {},
  };

  const socket: TrueNasSocket = async (url, on) => {
    const path = new URL(url).pathname;
    if (path !== (o.dialect === 'jsonrpc' ? '/api/current' : '/websocket')) throw new Error('404');
    state.opened.push(path);
    let loggedIn = false;
    let open = true;
    const send = (m: object) => queueMicrotask(() => open && on.message(JSON.stringify(m)));
    const event = (fields: unknown) => ({ msg: 'added', collection: 'reporting.realtime', fields });

    const answer = (method: string, params: unknown[]) => {
      if (method === 'auth.login_with_api_key') {
        loggedIn = params[0] === o.key;
        return { result: loggedIn };
      }
      if (!loggedIn) return { error: { errname: 'ENOTAUTHENTICATED', reason: 'Not authenticated' } };
      if (method === 'core.subscribe') {
        state.emit = (fields) => send({ jsonrpc: '2.0', method: 'collection_update', params: event(fields) });
        return { result: 'sub-1' };
      }
      return method in o.answers ? { result: o.answers[method] } : { error: { errname: 'ENOMETHOD' } };
    };

    return {
      send(text) {
        const m = JSON.parse(text);
        if (o.dialect === 'jsonrpc') {
          const { result, error } = answer(m.method, m.params);
          const reply = error
            ? { jsonrpc: '2.0', id: m.id, error: { code: -32001, message: 'Method call error', data: error } }
            : { jsonrpc: '2.0', id: m.id, result };
          return send(reply);
        }
        if (m.msg === 'connect') return send({ msg: 'connected', session: 'session-1' });
        if (m.msg === 'sub') {
          state.emit = (fields) => send(event(fields));
          return send({ msg: 'ready', subs: [m.id] });
        }
        if (m.msg === 'method') send({ msg: 'result', id: m.id, ...answer(m.method, m.params) });
      },
      close() {
        if (!open) return;
        open = false;
        state.closed++;
        queueMicrotask(on.closed);
      },
    };
  };

  return { socket, state };
}
