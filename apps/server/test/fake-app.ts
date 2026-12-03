import type { AppHttp, AppRequest } from '../src/platform/app-http.ts';

/** A reply with a status of its own, for a fake app to send. */
export class Reply {
  constructor(
    readonly status: number,
    readonly json?: unknown,
  ) {}
}

/**
 * An app that never touches the network. It answers each `METHOD /path` (the query left
 * out) with its sample reply, sent as JSON with a 200 unless it is a `Reply`, answers
 * anything else with a 404, and keeps every request it got. A test may change `answers` as it goes.
 */
export function fakeApp(answers: Record<string, unknown>) {
  const requests: AppRequest[] = [];
  const http: AppHttp = async (req) => {
    requests.push(req);
    const answer = answers[`${req.method ?? 'GET'} ${new URL(req.url).pathname}`];
    if (answer === undefined) return { status: 404, json: undefined };
    if (answer instanceof Reply) return { status: answer.status, json: answer.json };
    return { status: 200, json: structuredClone(answer) };
  };
  return { http, requests, answers };
}
