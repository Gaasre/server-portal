import { z } from 'zod';

const url = z
  .string()
  .trim()
  .transform((v) => v.replace(/\/+$/, ''))
  .pipe(z.url({ protocol: /^https?$/ }));
const optionalUrl = z.union([z.literal('').transform(() => undefined), url]).optional();

const Env = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  DATA_DIR: z.string().min(1).default('/data'),
  PUBLIC_URL: optionalUrl,
  LOCAL_URL: optionalUrl,
  TRUST_PROXY: z.enum(['', 'cloudflare']).default(''),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

export type Config = {
  port: number;
  dataDir: string;
  publicUrl: string | undefined;
  localUrl: string | undefined;
  trustProxy: 'cloudflare' | undefined;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
};

/** Reads the settings from the environment, and stops with a clear message when one is wrong. */
export function readConfig(env: Record<string, string | undefined> = process.env): Config {
  const parsed = Env.safeParse(env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Some settings are not valid:\n${lines.join('\n')}`);
  }
  const e = parsed.data;
  return {
    port: e.PORT,
    dataDir: e.DATA_DIR,
    publicUrl: e.PUBLIC_URL,
    localUrl: e.LOCAL_URL,
    trustProxy: e.TRUST_PROXY || undefined,
    logLevel: e.LOG_LEVEL,
  };
}
