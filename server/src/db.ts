import type { Collection, Db, ObjectId } from 'mongodb';
import type { ExpenseCategory, TransactionType } from '../../shared/categories';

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
  type: TransactionType;
  category: string;
  /** Midnight UTC of the calendar day. */
  date: Date;
  createdAt: Date;
  updatedAt?: Date;
}

export interface BudgetDoc {
  userId: string;
  category: ExpenseCategory;
  limitCents: number;
  updatedAt: Date;
}

/** Records which one-time data upgrades have finished. */
export interface MigrationDoc {
  _id: string;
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
  attempts: Collection<AttemptDoc>;
  migrations: Collection<MigrationDoc>;
}

export type WithObjectId<T> = T & { _id: ObjectId };

export function getCollections(db: Db): Collections {
  return {
    users: db.collection('users'),
    sessions: db.collection('sessions'),
    transactions: db.collection('transactions'),
    budgets: db.collection('budgets'),
    attempts: db.collection('attempts'),
    migrations: db.collection('migrations'),
  };
}

export async function ensureIndexes(c: Collections): Promise<void> {
  await Promise.all([
    c.users.createIndex({ email: 1 }, { unique: true }),
    c.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    c.sessions.createIndex({ userId: 1 }),
    c.attempts.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    c.transactions.createIndex({ userId: 1, date: -1, _id: -1 }),
    c.budgets.createIndex({ userId: 1, category: 1 }, { unique: true }),
  ]);
}
