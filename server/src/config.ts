import { z } from "zod";

export const DEFAULT_DATABASE = "finance-tracker";

const envSchema = z.object({
  // Defaults to the strict mode, so a host that forgets to set it still gets Secure cookies.
  NODE_ENV: z.enum(["development", "test", "production"]).default("production"),
  MONGODB_URI: z
    .string("MONGODB_URI is required.")
    .regex(
      /^mongodb(\+srv)?:\/\//,
      "MONGODB_URI must start with mongodb:// or mongodb+srv://.",
    ),
  MONGODB_DB: z.string().min(1).optional(),
  VERCEL_ENV: z.string().optional(),
  VERCEL_DEPLOYMENT_ID: z.string().optional(),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(1),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
});

export interface Config {
  mongoUri: string;
  mongoDb: string;
  /** Set on Vercel. Older data is upgraded once for each deployment. */
  deployment?: string;
  logLevel: string;
  /** Number of reverse proxies in front of the API; decides which address is the client's. */
  trustProxy: number;
  sessionTtlMs: number;
  secureCookies: boolean;
}

export function loadConfig(
  env: Record<string, string | undefined> = process.env,
): Config {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map(
      (i) => `  ${i.path.join(".")}: ${i.message}`,
    );
    throw new Error(`Invalid server configuration:\n${problems.join("\n")}`);
  }
  const e = parsed.data;
  return {
    mongoUri: e.MONGODB_URI,
    // Previews get the production connection string, so they must use another database.
    mongoDb:
      e.MONGODB_DB ??
      (e.VERCEL_ENV === "preview"
        ? `${DEFAULT_DATABASE}-preview`
        : DEFAULT_DATABASE),
    deployment: e.VERCEL_DEPLOYMENT_ID,
    logLevel: e.LOG_LEVEL,
    trustProxy: e.TRUST_PROXY,
    sessionTtlMs: e.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
    secureCookies: e.NODE_ENV === "production",
  };
}
