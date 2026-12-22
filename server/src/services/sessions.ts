import { createHash, randomBytes } from "node:crypto";
import type { Collections, SessionDoc } from "../db";

const hash = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export function createSessionService({ sessions }: Collections, ttlMs: number) {
  return {
    /** Returns the token for the cookie. Only its hash is stored. */
    async create(userId: string): Promise<string> {
      const token = randomBytes(32).toString("base64url");
      const now = Date.now();
      await sessions.insertOne({
        _id: hash(token),
        userId,
        createdAt: new Date(now),
        expiresAt: new Date(now + ttlMs),
      });
      return token;
    },

    /** MongoDB's TTL sweep runs once a minute, so expiry is checked here too. */
    find(token: string): Promise<SessionDoc | null> {
      return sessions.findOne({
        _id: hash(token),
        expiresAt: { $gt: new Date() },
      });
    },

    async revoke(token: string): Promise<void> {
      await sessions.deleteOne({ _id: hash(token) });
    },

    async revokeAll(userId: string, exceptSessionId?: string): Promise<void> {
      await sessions.deleteMany({
        userId,
        ...(exceptSessionId ? { _id: { $ne: exceptSessionId } } : {}),
      });
    },
  };
}

export type SessionService = ReturnType<typeof createSessionService>;
