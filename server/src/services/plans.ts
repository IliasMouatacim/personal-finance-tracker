import { ObjectId } from "mongodb";
import type { ExpenseCategory } from "../../../shared/categories";
import { monthRange } from "../../../shared/dates";
import type { GoalInput } from "../../../shared/schemas";
import type { Budget, Goal } from "../../../shared/types";
import {
  inDollars,
  type Collections,
  type GoalDoc,
  type WithObjectId,
} from "../db";
import { notFound } from "../errors";

const toGoal = (doc: WithObjectId<GoalDoc>): Goal => ({
  id: doc._id.toString(),
  name: doc.name,
  targetCents: doc.targetCents,
  savedCents: doc.savedCents,
});

function goalOf(userId: string, id: string) {
  if (!/^[0-9a-f]{24}$/i.test(id)) throw notFound("Goal");
  return { _id: new ObjectId(id), userId };
}

/** Monthly budgets and savings goals. */
export function createPlanService({
  budgets,
  goals,
  transactions,
}: Collections) {
  return {
    /** A month's budgets, each with what has been spent against it. */
    async budgets(userId: string, month: string): Promise<Budget[]> {
      const { start, end } = monthRange(month);
      const [docs, spent] = await Promise.all([
        budgets.find({ userId, month }).sort({ category: 1 }).toArray(),
        transactions
          .aggregate<{ _id: string; total: number }>([
            {
              $match: {
                userId,
                type: "expense",
                date: { $gte: start, $lt: end },
              },
            },
            { $group: { _id: "$category", total: { $sum: "$amountCents" } } },
          ])
          .toArray(),
      ]);
      return docs.map(({ category, limitCents }) => ({
        category,
        month,
        limitCents,
        spentCents: spent.find((s) => s._id === category)?.total ?? 0,
      }));
    },

    async setBudget(
      userId: string,
      month: string,
      category: ExpenseCategory,
      limitCents: number,
    ): Promise<void> {
      await budgets.updateOne(
        { userId, month, category },
        {
          $set: { limitCents, limit: inDollars(limitCents) },
          $setOnInsert: { createdAt: new Date() },
        },
        { upsert: true },
      );
    },

    async removeBudget(
      userId: string,
      month: string,
      category: string,
    ): Promise<void> {
      await budgets.deleteOne({ userId, month, category });
    },

    async goals(userId: string): Promise<Goal[]> {
      const docs = await goals
        .find({ userId })
        .sort({ createdAt: -1, _id: -1 })
        .toArray();
      return docs.map(toGoal);
    },

    async createGoal(
      userId: string,
      { name, targetCents }: GoalInput,
    ): Promise<Goal> {
      const doc = {
        userId,
        name,
        targetCents,
        target: inDollars(targetCents),
        savedCents: 0,
        saved: 0,
        createdAt: new Date(),
      };
      const { insertedId } = await goals.insertOne(doc);
      return toGoal({ ...doc, _id: insertedId });
    },

    /** Added inside the database, so two contributions at once both count. */
    async contribute(
      userId: string,
      id: string,
      amountCents: number,
    ): Promise<Goal> {
      const doc = await goals.findOneAndUpdate(
        goalOf(userId, id),
        [
          { $set: { savedCents: { $add: ["$savedCents", amountCents] } } },
          { $set: { saved: { $divide: ["$savedCents", 100] } } },
        ],
        { returnDocument: "after" },
      );
      if (!doc) throw notFound("Goal");
      return toGoal(doc);
    },

    async removeGoal(userId: string, id: string): Promise<void> {
      const { deletedCount } = await goals.deleteOne(goalOf(userId, id));
      if (deletedCount === 0) throw notFound("Goal");
    },
  };
}

export type PlanService = ReturnType<typeof createPlanService>;
