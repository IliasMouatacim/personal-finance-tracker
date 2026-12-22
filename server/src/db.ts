import type { Collection, Db, ObjectId } from "mongodb";
import type { TransactionType } from "../../shared/categories";

export interface UserDoc {
  email: string;
  /** bcrypt hash. */
  password: string;
  createdAt?: Date;
}

export interface SessionDoc {
  /** SHA-256 of the cookie token, so a leaked database cannot be used to sign in. */
  _id: string;
  userId: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface TransactionDoc {
  userId: string;
  description: string;
  amountCents: number;
  /** Dollars. See `inDollars`. */
  amount: number;
  type: TransactionType;
  category: string;
  /** Midnight UTC of the calendar day. */
  date: Date;
  createdAt: Date;
  updatedAt?: Date;
}

export interface BudgetDoc {
  userId: string;
  /** YYYY-MM */
  month: string;
  category: string;
  limitCents: number;
  limit: number;
  createdAt: Date;
}

export interface GoalDoc {
  userId: string;
  name: string;
  targetCents: number;
  target: number;
  savedCents: number;
  saved: number;
  createdAt: Date;
}

/**
 * Cents are what this app reads and adds up. Each amount is also written in
 * dollars, the only form the first version of Ledger reads, so that going back
 * to it loses nothing.
 */
export const inDollars = (cents: number) => cents / 100;

/** Records which deployment last upgraded older data. */
export interface MigrationDoc {
  _id: string;
  deployment: string;
  finishedAt: Date;
}

/** Recent tries at something limited, such as signing in. */
export interface AttemptDoc {
  _id: string;
  count: number;
  expiresAt: Date;
}

export interface Collections {
  users: Collection<UserDoc>;
  sessions: Collection<SessionDoc>;
  transactions: Collection<TransactionDoc>;
  budgets: Collection<BudgetDoc>;
  goals: Collection<GoalDoc>;
  attempts: Collection<AttemptDoc>;
  migrations: Collection<MigrationDoc>;
}

export type WithObjectId<T> = T & { _id: ObjectId };

export function getCollections(db: Db): Collections {
  return {
    users: db.collection("users"),
    sessions: db.collection("sessions"),
    transactions: db.collection("transactions"),
    budgets: db.collection("budgets"),
    goals: db.collection("goals"),
    attempts: db.collection("attempts"),
    migrations: db.collection("migrations"),
  };
}

export async function ensureIndexes(c: Collections): Promise<void> {
  await Promise.all([
    c.users.createIndex({ email: 1 }, { unique: true }),
    c.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    c.sessions.createIndex({ userId: 1 }),
    c.attempts.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    c.transactions.createIndex({ userId: 1, date: -1, _id: -1 }),
    c.budgets.createIndex(
      { userId: 1, month: 1, category: 1 },
      { unique: true },
    ),
    c.goals.createIndex({ userId: 1 }),
  ]);
}
