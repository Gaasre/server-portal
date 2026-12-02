// Sign-in and sign-out go to Better Auth's two open routes; everything else goes through the typed API.

async function post(path: string, body: unknown) {
  return fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    credentials: 'same-origin',
  });
}

/** Signs in. Returns undefined when it worked, or what to tell the person. */
export async function signIn(email: string, password: string): Promise<string | undefined> {
  const res = await post('/api/auth/sign-in/email', { email: email.trim(), password, rememberMe: true });
  if (res.ok) return undefined;
  if (res.status === 429) return 'Too many tries. Wait a minute, then try again.';
  const code = ((await res.json().catch(() => ({}))) as { code?: string }).code ?? '';
  if (code.includes('BANNED')) return 'Your sign-in is stopped. Ask the admin to allow it.';
  return 'That email and password do not match.';
}

export async function signOut() {
  await post('/api/auth/sign-out', {});
}
