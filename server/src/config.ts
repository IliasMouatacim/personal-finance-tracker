import { z } from 'zod';

const envSchema = z.object({
  // Defaults to the strict mode, so a host that forgets to set it still gets Secure cookies.
  NODE_ENV: z.enum(['development', 'test', 'production']).default('production'),
  PORT: z.coerce.number().int().min(0).max(65535).default(3001),
  MONGODB_URI: z
    .string('MONGODB_URI is required.')
    .regex(/^mongodb(\+srv)?:\/\//, 'MONGODB_URI must start with mongodb:// or mongodb+srv://.'),
  MONGODB_DB: z.string().min(1).default('finance-tracker'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(1),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
});

export interface Config {
  port: number;
  mongoUri: string;
  mongoDb: string;
  logLevel: string;
  /** Number of reverse proxies in front of the API; decides which address is the client's. */
  trustProxy: number;
  sessionTtlMs: number;
  secureCookies: boolean;
  rateLimits: boolean;
}

export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid server configuration:\n${problems.join('\n')}`);
  }
  const e = parsed.data;
  return {
    port: e.PORT,
    mongoUri: e.MONGODB_URI,
    mongoDb: e.MONGODB_DB,
    logLevel: e.LOG_LEVEL,
    trustProxy: e.TRUST_PROXY,
    sessionTtlMs: e.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
    secureCookies: e.NODE_ENV === 'production',
    rateLimits: true,
  };
}
