import { MongoServerError } from 'mongodb';
import type { Collections } from './db';
import type { Logger } from './logger';

/**
 * Upgrades data written by version 0.1. Every step only touches records that
 * still need it, so running this on each start is safe, and it removes nothing.
 */
export async function migrate(c: Collections, log: Logger): Promise<void> {
  // 0.1 stored `amount` as floating-point dollars. The old field is kept.
  const amounts = await c.transactions.updateMany(
    { amountCents: { $exists: false }, amount: { $type: 'number' } } as object,
    [{ $set: { amountCents: { $round: [{ $multiply: ['$amount', 100] }, 0] } } }],
  );
  if (amounts.modifiedCount > 0) {
    log.info({ count: amounts.modifiedCount }, 'converted amounts to cents');
  }

  // 0.1 treated emails as case-sensitive. Accounts that would collide are left
  // as they are; sign-in still finds them by their exact spelling.
  for await (const user of c.users.find({ email: { $regex: /[A-Z]/ } })) {
    try {
      await c.users.updateOne({ _id: user._id }, { $set: { email: user.email.toLowerCase() } });
    } catch (err) {
      if (!(err instanceof MongoServerError && err.code === 11000)) throw err;
      log.warn({ userId: user._id.toString() }, 'kept mixed-case email: lowercase form is taken');
    }
  }
}
