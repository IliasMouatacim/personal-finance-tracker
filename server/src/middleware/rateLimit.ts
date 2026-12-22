import type { Request, RequestHandler, Response } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import type { Config } from '../config';
import { HttpError } from '../errors';

const MINUTE = 60_000;

const ipKey = (req: Request) => ipKeyGenerator(req.ip ?? '');
const emailKey = (req: Request) => {
  const email: unknown = req.body?.email;
  return typeof email === 'string' ? email.trim().toLowerCase().slice(0, 254) : ipKey(req);
};
const userKey = (_req: Request, res: Response) => String(res.locals.userId);

/** Counters live in this process. Running several instances needs a shared store. */
export function createRateLimits(config: Config) {
  const limit = (options: {
    windowMs: number;
    max: number;
    key: (req: Request, res: Response) => string;
    failuresOnly?: boolean;
  }): RequestHandler =>
    rateLimit({
      windowMs: options.windowMs,
      limit: options.max,
      keyGenerator: options.key,
      skipSuccessfulRequests: options.failuresOnly ?? false,
      skip: () => !config.rateLimits,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, _res, next) =>
        next(
          new HttpError(
            429,
            'rate_limited',
            'Too many attempts. Wait a few minutes and try again.',
          ),
        ),
    });

  return {
    /** Password guessing against one account, and spraying from one address. */
    login: [
      limit({ windowMs: 15 * MINUTE, max: 100, key: ipKey, failuresOnly: true }),
      limit({ windowMs: 15 * MINUTE, max: 10, key: emailKey, failuresOnly: true }),
    ],
    register: limit({ windowMs: 60 * MINUTE, max: 50, key: ipKey }),
    /** Re-entering a password inside a session. */
    passwordCheck: limit({ windowMs: 15 * MINUTE, max: 10, key: userKey, failuresOnly: true }),
    /** Everything behind a session. */
    user: limit({ windowMs: MINUTE, max: 300, key: userKey }),
  };
}

export type RateLimits = ReturnType<typeof createRateLimits>;
