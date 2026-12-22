export const EXPENSE_CATEGORIES = [
  "Food",
  "Transport",
  "Housing",
  "Entertainment",
  "Healthcare",
  "Shopping",
  "Other",
] as const;

export const INCOME_CATEGORIES = [
  "Salary",
  "Freelance",
  "Investment",
  "Gift",
  "Other",
] as const;

export const TRANSACTION_TYPES = ["expense", "income"] as const;

export type TransactionType = (typeof TRANSACTION_TYPES)[number];
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export function categoriesFor(type: TransactionType): readonly string[] {
  return type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}
