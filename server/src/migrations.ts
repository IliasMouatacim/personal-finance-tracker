import { MongoServerError } from "mongodb";
import type { Collections } from "./db";
import type { Logger } from "./logger";

const UPGRADE = "dollars-to-cents";

/** [collection, dollar field, cents field] */
const MONEY_FIELDS = [
  ["transactions", "amount", "amountCents"],
  ["budgets", "limit", "limitCents"],
  ["goals", "target", "targetCents"],
  ["goals", "saved", "savedCents"],
] as const;

/**
 * Brings data written by the first version of Ledger up to date. That version
 * keeps only dollar fields, which this one still writes next to the cents, so
 * where the two disagree the first version made the latest change.
 *
 * Runs once per deployment, so going back to the first version for a while and
 * then deploying again also works. It is safe to repeat and removes nothing.
 */
export async function migrate(
  c: Collections,
  log: Logger,
  deployment?: string,
): Promise<void> {
  if (
    deployment &&
    (await c.migrations.findOne({ _id: UPGRADE, deployment }))
  ) {
    return;
  }

  for (const [collection, dollars, cents] of MONEY_FIELDS) {
    const inCents = {
      $round: [{ $multiply: [`$${dollars}`, 100] }, 0],
    };
    const { modifiedCount } = await c[collection].updateMany(
      {
        [dollars]: { $type: "number" },
        $expr: { $ne: [`$${cents}`, inCents] },
      } as object,
      [{ $set: { [cents]: inCents } }],
    );
    if (modifiedCount > 0) {
      log.info({ collection, cents, count: modifiedCount }, "stored as cents");
    }
  }

  // Emails were once case-sensitive. Accounts that would collide are left as
  // they are; sign-in still finds them by their exact spelling.
  for await (const user of c.users.find({ email: { $regex: /[A-Z]/ } })) {
    try {
      await c.users.updateOne(
        { _id: user._id },
        { $set: { email: user.email.toLowerCase() } },
      );
    } catch (err) {
      if (!(err instanceof MongoServerError && err.code === 11000)) throw err;
      log.warn(
        { userId: user._id.toString() },
        "kept mixed-case email: lowercase form is taken",
      );
    }
  }

  if (deployment) {
    await c.migrations.updateOne(
      { _id: UPGRADE },
      { $set: { deployment, finishedAt: new Date() } },
      { upsert: true },
    );
  }
}
