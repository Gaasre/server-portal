import type { z } from 'zod';

/** Words a person can act on, from whatever the API threw. */
export function messageOf(err: unknown): string {
  type Issues = { issues?: { message: string }[] };
  const e = err as Issues & { code?: string; message?: string; data?: Issues };
  // The server's validation issues, or the same schema's issues found here before sending.
  const issue = e?.data?.issues?.[0] ?? e?.issues?.[0];
  if (issue) return issue.message;
  if (e?.code === 'UNAUTHORIZED') return 'You are signed out. Sign in again.';
  if (e?.code === 'FORBIDDEN') return 'Only the admin can do that.';
  if (e?.message && e.code && e.code !== 'INTERNAL_SERVER_ERROR') return e.message;
  if (err instanceof TypeError) return 'The portal cannot be reached. Check the connection and try again.';
  return 'Something went wrong. Try again.';
}

/** The first problem with each field, checked with the same schema the server uses. */
export function fieldErrors<T extends z.ZodType>(schema: T, value: unknown) {
  const res = schema.safeParse(value);
  if (res.success)
    return { ok: true as const, value: res.data as z.infer<T>, errors: {} as Record<string, string> };
  const errors: Record<string, string> = {};
  for (const issue of res.error.issues) {
    const key = String(issue.path[0] ?? '');
    errors[key] ??= issue.message;
  }
  return { ok: false as const, errors };
}
