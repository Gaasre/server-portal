import { describe, expect, test } from 'bun:test';
import { testApp } from './helpers.ts';

describe('setup', () => {
  test('creates one admin, then refuses a second', async () => {
    const { client } = testApp();
    expect(await client().setup.status()).toEqual({ needed: true });
    const admin = await client().setup.createAdmin({
      name: 'Alex',
      email: 'Alex@Example.com',
      password: 'admin-password',
    });
    expect(admin).toMatchObject({ email: 'alex@example.com', role: 'admin' });
    expect(await client().setup.status()).toEqual({ needed: false });
    expect(
      client().setup.createAdmin({ name: 'Eve', email: 'eve@example.com', password: 'other-password' }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });
});

describe('sign-in', () => {
  test('needs a session for everything but setup and system', async () => {
    const { client } = testApp();
    expect(client().me.get()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  test('a session cookie is marked Secure only over HTTPS', async () => {
    const { app, client } = testApp({ env: { TRUST_PROXY: 'cloudflare' } });
    await client().setup.createAdmin({ name: 'Alex', email: 'alex@example.com', password: 'admin-password' });
    const signIn = (origin: string, extra: Record<string, string> = {}) =>
      app.request('http://portal.example.com/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin, ...extra },
        body: JSON.stringify({ email: 'alex@example.com', password: 'admin-password' }),
      });
    const home = await signIn('http://portal.example.com');
    expect(home.headers.getSetCookie().join()).not.toContain('Secure');
    const away = await signIn('https://portal.example.com', { 'cf-visitor': '{"scheme":"https"}' });
    expect(away.status).toBe(200);
    expect(away.headers.getSetCookie().join()).toContain('Secure');
  });
});

describe('members', () => {
  test('a member cannot manage members', async () => {
    const t = testApp();
    const member = await t.withMember(await t.withAdmin());
    expect((await member.me.get()).role).toBe('member');
    expect(member.members.list()).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  test('a member whose sign-in is stopped is signed out', async () => {
    const t = testApp();
    const admin = await t.withAdmin();
    const member = await t.withMember(admin);
    const sam = (await admin.members.list()).find((m) => m.email === 'sam@example.com')!;
    await admin.members.setSignIn({ id: sam.id, allowed: false });
    expect(member.me.get()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(t.signIn('sam@example.com', 'member-password')).rejects.toThrow();
  });
});
