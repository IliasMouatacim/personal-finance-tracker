import { Router } from "express";
import {
  changePasswordSchema,
  deleteAccountSchema,
  loginSchema,
  registerSchema,
} from "../../../shared/schemas";
import { HttpError } from "../errors";
import { addressOf } from "../middleware/rateLimit";
import type {
  AuthedResponse,
  requireSession,
  SessionCookie,
} from "../middleware/session";
import { parse } from "../middleware/validate";
import type { AttemptLimiter } from "../services/attempts";
import type { SessionService } from "../services/sessions";
import { toUser, type UserService } from "../services/users";

export function authRoutes(deps: {
  users: UserService;
  sessions: SessionService;
  cookie: SessionCookie;
  auth: ReturnType<typeof requireSession>;
  attempts: AttemptLimiter;
}) {
  const { users, sessions, cookie, auth, attempts } = deps;
  const router = Router();

  router.post("/register", async (req, res) => {
    const { email, password } = parse(registerSchema, req.body);
    await attempts.register(addressOf(req));
    const user = await users.register(email, password);
    cookie.set(res, await sessions.create(user._id.toString()));
    res.status(201).json(toUser(user));
  });

  router.post("/login", async (req, res) => {
    const { email, password } = parse(loginSchema, req.body);
    const user = await attempts.login(addressOf(req), email, () =>
      users.authenticate(email, password),
    );
    cookie.set(res, await sessions.create(user._id.toString()));
    res.json(toUser(user));
  });

  router.post("/logout", async (req, res) => {
    const token = cookie.read(req);
    if (token) await sessions.revoke(token);
    cookie.clear(res);
    res.status(204).end();
  });

  router.get("/me", auth, async (_req, res: AuthedResponse) => {
    const user = await users.findById(res.locals.userId);
    if (!user)
      throw new HttpError(401, "unauthenticated", "Sign in to continue.");
    res.json(toUser(user));
  });

  router.post("/password", auth, async (req, res: AuthedResponse) => {
    const { currentPassword, newPassword } = parse(
      changePasswordSchema,
      req.body,
    );
    const { userId, sessionId } = res.locals;
    await attempts.passwordCheck(userId, () =>
      users.changePassword(userId, currentPassword, newPassword),
    );
    await sessions.revokeAll(userId, sessionId);
    res.status(204).end();
  });

  router.delete("/account", auth, async (req, res: AuthedResponse) => {
    const { password } = parse(deleteAccountSchema, req.body);
    const { userId } = res.locals;
    await attempts.passwordCheck(userId, () =>
      users.deleteAccount(userId, password),
    );
    cookie.clear(res);
    res.status(204).end();
  });

  return router;
}
