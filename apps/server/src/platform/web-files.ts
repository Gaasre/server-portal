import { join, normalize, sep } from 'node:path';

/** Serves the built web app: hashed assets cached for a year, every other page gets index.html. */
export function createWebFiles(dir: string | undefined) {
  const root = dir ? normalize(dir) : undefined;

  async function file(pathname: string) {
    if (!root) return undefined;
    const path = normalize(join(root, decodeURIComponent(pathname)));
    if (path !== root && !path.startsWith(root + sep)) return undefined;
    const f = Bun.file(path);
    return (await f.exists()) && f.size > 0 ? f : undefined;
  }

  return async function serve(pathname: string): Promise<Response> {
    const asset = pathname !== '/' ? await file(pathname) : undefined;
    if (asset) {
      const immutable = pathname.startsWith('/assets/');
      return new Response(asset, {
        headers: {
          'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
        },
      });
    }
    const index = await file('/index.html');
    if (!index) return new Response('The web app is not built.', { status: 404 });
    return new Response(index, { headers: { 'cache-control': 'no-cache' } });
  };
}
