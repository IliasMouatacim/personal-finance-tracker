import { createHash } from "node:crypto";
import { MongoServerError } from "mongodb";
import type { AttemptDoc, Collections } from "../db";
import { HttpError } from "../errors";

const MINUTE = 60_000;

interface Rule {
  name: string;
  max: number;
  windowMs: number;
}

const RULES = {
  loginAddress: { name: "login-address", max: 100, windowMs: 15 * MINUTE },
  loginAccount: { name: "login-account", max: 10, windowMs: 15 * MINUTE },
  register: { name: "register", max: 50, windowMs: 60 * MINUTE },
  passwordCheck: { name: "password-check", max: 10, windowMs: 15 * MINUTE },
} satisfies Record<string, Rule>;

/** Counted in the database, so the limits hold however many instances are running. */
export function createAttemptLimiter({ attempts }: Collections) {
  // Hashed, because subjects are email and network addresses.
  const idOf = (rule: Rule, subject: string) =>
    createHash("sha256").update(`${rule.name}:${subject}`).digest("hex");

  async function count(rule: Rule, subject: string): Promise<number> {
    const now = new Date();
    const open = { $gt: ["$expiresAt", now] };
    const upsert = () =>
      attempts.findOneAndUpdate(
        { _id: idOf(rule, subject) },
        [
          {
            $set: {
              count: { $cond: [open, { $add: ["$count", 1] }, 1] },
              expiresAt: {
                $cond: [
                  open,
                  "$expiresAt",
                  new Date(now.getTime() + rule.windowMs),
                ],
              },
            },
          },
        ],
        { upsert: true, returnDocument: "after" },
      );
    const doc: AttemptDoc | null = await upsert().catch((err: unknown) => {
      // Two first attempts at once: the other one created the record, so this one updates it.
      if (err instanceof MongoServerError && err.code === 11000)
        return upsert();
      throw err;
    });
    return doc?.count ?? 1;
  }

  async function take(rule: Rule, subject: string) {
    if ((await count(rule, subject)) > rule.max) {
      throw new HttpError(
        429,
        "rate_limited",
        "Too many attempts. Wait a few minutes and try again.",
      );
    }
  }

  /**
   * Counts the attempt before the work, so parallel guesses cannot slip through,
   * and takes it back if the work succeeds.
   */
  async function limitFailures<T>(
    limits: [Rule, string][],
    work: () => Promise<T>,
  ): Promise<T> {
    for (const [rule, subject] of limits) await take(rule, subject);
    const result = await work();
    await Promise.all(
      limits.map(([rule, subject]) =>
        attempts.updateOne(
          { _id: idOf(rule, subject), count: { $gt: 0 } },
          { $inc: { count: -1 } },
        ),
      ),
    );
    return result;
  }

  return {
    register: (address: string) => take(RULES.register, address),
    login: <T>(address: string, email: string, work: () => Promise<T>) =>
      limitFailures(
        [
          [RULES.loginAddress, address],
          [RULES.loginAccount, email.toLowerCase()],
        ],
        work,
      ),
    passwordCheck: <T>(userId: string, work: () => Promise<T>) =>
      limitFailures([[RULES.passwordCheck, userId]], work),
  };
}

export type AttemptLimiter = ReturnType<typeof createAttemptLimiter>;
