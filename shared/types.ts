import type { ExpenseCategory, TransactionType } from './categories';

export interface User {
  email: string;
  createdAt: string | null;
}

export interface Transaction {
  id: string;
  description: string;
  amountCents: number;
  type: TransactionType;
  category: string;
  /** YYYY-MM-DD */
  date: string;
}

export interface TransactionPage {
  items: Transaction[];
  page: number;
  pageSize: number;
  total: number;
}

export interface MonthTotals {
  month: string;
  incomeCents: number;
  expenseCents: number;
}

export interface Summary {
  month: string;
  incomeCents: number;
  expenseCents: number;
  /** Income minus expenses over every entry, not only this month's. */
  balanceCents: number;
  /** Largest first. */
  spendingByCategory: { category: string; amountCents: number }[];
  /** Six months ending with `month`, oldest first. */
  trend: MonthTotals[];
}

export interface Budget {
  category: ExpenseCategory;
  limitCents: number;
}

export type ErrorCode =
  | 'validation_failed'
  | 'unauthenticated'
  | 'invalid_credentials'
  | 'forbidden'
  | 'not_found'
  | 'email_taken'
  | 'payload_too_large'
  | 'rate_limited'
  | 'internal';

export interface ApiErrorBody {
  error: {
    code: ErrorCode;
    message: string;
    /** Field name to message, for validation errors. */
    fields?: Record<string, string>;
    requestId?: string;
  };
}
