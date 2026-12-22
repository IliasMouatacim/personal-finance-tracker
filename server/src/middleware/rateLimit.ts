import type { Request, Response } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { HttpError } from "../errors";

/** The visitor's address. An IPv6 visitor owns a whole network, so that counts as one. */
export const addressOf = (req: Request) => ipKeyGenerator(req.ip ?? "");

/**
 * Stops a runaway client. Counted per instance to spare the database a write on
 * every request; the limits that protect passwords are in services/attempts.ts.
 */
export const limitRequests = () =>
  rateLimit({
    windowMs: 60_000,
    limit: 300,
    keyGenerator: (_req: Request, res: Response) => String(res.locals.userId),
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(
        new HttpError(
          429,
          "rate_limited",
          "Too many requests. Wait a minute and try again.",
        ),
      ),
  });
