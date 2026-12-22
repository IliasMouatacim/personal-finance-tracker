import type { CookieOptions, NextFunction, Request, Response } from "express";
import type { Config } from "../config";
import { HttpError } from "../errors";
import type { SessionService } from "../services/sessions";

export interface SessionLocals {
  userId: string;
  sessionId: string;
}

/** Response type for handlers that sit behind `requireSession`. */
export type AuthedResponse = Response<unknown, SessionLocals>;

function readCookie(req: Request, name: string): string | undefined {
  for (const part of req.headers.cookie?.split(";") ?? []) {
    const eq = part.indexOf("=");
    if (eq > 0 && part.slice(0, eq).trim() === name)
      return part.slice(eq + 1).trim();
  }
  return undefined;
}

export function createSessionCookie(config: Config) {
  // The __Host- prefix makes browsers refuse the cookie unless it is Secure and host-only.
  const name = config.secureCookies ? "__Host-session" : "session";
  const options: CookieOptions = {
    httpOnly: true,
    secure: config.secureCookies,
    sameSite: "lax",
    path: "/",
  };
  return {
    read: (req: Request) => readCookie(req, name),
    set: (res: Response, token: string) =>
      res.cookie(name, token, { ...options, maxAge: config.sessionTtlMs }),
    clear: (res: Response) => res.clearCookie(name, options),
  };
}

export type SessionCookie = ReturnType<typeof createSessionCookie>;

export function requireSession(
  cookie: SessionCookie,
  sessions: SessionService,
) {
  return async (req: Request, res: AuthedResponse, next: NextFunction) => {
    const token = cookie.read(req);
    const session = token ? await sessions.find(token) : null;
    if (!session) {
      if (token) cookie.clear(res);
      throw new HttpError(401, "unauthenticated", "Sign in to continue.");
    }
    res.locals.userId = session.userId;
    res.locals.sessionId = session._id;
    next();
  };
}
