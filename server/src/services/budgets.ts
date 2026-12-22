import type { ExpenseCategory } from '../../../shared/categories';
import type { Budget } from '../../../shared/types';
import type { Collections } from '../db';

export function createBudgetService({ budgets }: Collections) {
  return {
    async list(userId: string): Promise<Budget[]> {
      const docs = await budgets.find({ userId }).sort({ category: 1 }).toArray();
      return docs.map(({ category, limitCents }) => ({ category, limitCents }));
    },

    async set(userId: string, category: ExpenseCategory, limitCents: number): Promise<Budget> {
      await budgets.updateOne(
        { userId, category },
        { $set: { limitCents, updatedAt: new Date() } },
        { upsert: true },
      );
      return { category, limitCents };
    },

    async remove(userId: string, category: ExpenseCategory): Promise<void> {
      await budgets.deleteOne({ userId, category });
    },
  };
}

export type BudgetService = ReturnType<typeof createBudgetService>;
