/** Marks cookies Secure when the browser came over HTTPS. At home over plain HTTP they stay as they are. */
export function copyCookies(from: Headers, to: Headers, https: boolean) {
  for (const cookie of from.getSetCookie()) {
    to.append('set-cookie', https && !/;\s*secure/i.test(cookie) ? `${cookie}; Secure` : cookie);
  }
}
