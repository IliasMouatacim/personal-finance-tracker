import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../errors";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Writes must carry a custom header. Another site cannot add one without a CORS
 * preflight, which this API never approves, so forged requests stop here even
 * if a browser were to attach the session cookie.
 */
export function requireAppHeader(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  if (!SAFE_METHODS.has(req.method) && !req.get("x-requested-with")) {
    throw new HttpError(
      403,
      "forbidden",
      "Requests must include the X-Requested-With header.",
    );
  }
  next();
}
