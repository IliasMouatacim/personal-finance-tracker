import { ObjectId, type Filter } from "mongodb";
import { dateToDay, dayToDate, monthRange } from "../../../shared/dates";
import type {
  TransactionFilter,
  TransactionInput,
  TransactionListQuery,
} from "../../../shared/schemas";
import type {
  MonthTotals,
  Summary,
  Transaction,
  TransactionPage,
} from "../../../shared/types";
import {
  inDollars,
  type Collections,
  type TransactionDoc,
  type WithObjectId,
} from "../db";
import { notFound } from "../errors";

function toTransaction(doc: WithObjectId<TransactionDoc>): Transaction {
  return {
    id: doc._id.toString(),
    description: doc.description,
    amountCents: doc.amountCents,
    type: doc.type,
    category: doc.category,
    date: dateToDay(doc.date),
  };
}

function toFields(input: TransactionInput) {
  return {
    description: input.description,
    amountCents: input.amountCents,
    amount: inDollars(input.amountCents),
    type: input.type,
    category: input.category,
    date: dayToDate(input.date),
  };
}

function buildFilter(
  userId: string,
  f: TransactionFilter,
): Filter<TransactionDoc> {
  const filter: Filter<TransactionDoc> = { userId };
  if (f.month) {
    const { start, end } = monthRange(f.month);
    filter.date = { $gte: start, $lt: end };
  }
  if (f.type) filter.type = f.type;
  if (f.category) filter.category = f.category;
  if (f.q) {
    const contains = {
      $regex: f.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      $options: "i",
    };
    filter.$or = [{ description: contains }, { category: contains }];
  }
  return filter;
}

/** An id that cannot exist is simply not found. */
function ownedBy(userId: string, id: string): Filter<TransactionDoc> {
  if (!/^[0-9a-f]{24}$/i.test(id)) throw notFound("Transaction");
  return { _id: new ObjectId(id), userId };
}

export function createTransactionService({ transactions }: Collections) {
  const newestFirst = { date: -1, _id: -1 } as const;

  return {
    async list(
      userId: string,
      query: TransactionListQuery,
    ): Promise<TransactionPage> {
      const { page, pageSize, ...rest } = query;
      const filter = buildFilter(userId, rest);
      const [docs, total] = await Promise.all([
        transactions
          .find(filter)
          .sort(newestFirst)
          .skip((page - 1) * pageSize)
          .limit(pageSize)
          .toArray(),
        transactions.countDocuments(filter),
      ]);
      return { items: docs.map(toTransaction), page, pageSize, total };
    },

    async *stream(
      userId: string,
      filter: TransactionFilter,
    ): AsyncGenerator<Transaction> {
      for await (const doc of transactions
        .find(buildFilter(userId, filter))
        .sort(newestFirst)) {
        yield toTransaction(doc);
      }
    },

    async create(
      userId: string,
      input: TransactionInput,
    ): Promise<Transaction> {
      const doc = { userId, ...toFields(input), createdAt: new Date() };
      const { insertedId } = await transactions.insertOne(doc);
      return toTransaction({ ...doc, _id: insertedId });
    },

    async update(
      userId: string,
      id: string,
      input: TransactionInput,
    ): Promise<Transaction> {
      const doc = await transactions.findOneAndUpdate(
        ownedBy(userId, id),
        { $set: { ...toFields(input), updatedAt: new Date() } },
        { returnDocument: "after" },
      );
      if (!doc) throw notFound("Transaction");
      return toTransaction(doc);
    },

    async remove(userId: string, id: string): Promise<void> {
      const { deletedCount } = await transactions.deleteOne(
        ownedBy(userId, id),
      );
      if (deletedCount === 0) throw notFound("Transaction");
    },

    /** Totals over every entry: per month, newest first, and per spending category, largest first. */
    async summarize(userId: string): Promise<Summary> {
      const groups = await transactions
        .aggregate<{
          _id: { month: string; type: string; category: string };
          total: number;
        }>([
          { $match: { userId } },
          {
            $group: {
              _id: {
                month: { $dateToString: { date: "$date", format: "%Y-%m" } },
                type: "$type",
                category: "$category",
              },
              total: { $sum: "$amountCents" },
            },
          },
        ])
        .toArray();

      const months = new Map<string, MonthTotals>();
      const spending = new Map<string, number>();
      for (const { _id, total } of groups) {
        const month = months.get(_id.month) ?? {
          month: _id.month,
          incomeCents: 0,
          expenseCents: 0,
        };
        months.set(_id.month, month);
        if (_id.type === "income") {
          month.incomeCents += total;
        } else {
          month.expenseCents += total;
          spending.set(_id.category, (spending.get(_id.category) ?? 0) + total);
        }
      }
      return {
        months: [...months.values()].sort((a, b) =>
          b.month.localeCompare(a.month),
        ),
        spendingByCategory: [...spending]
          .map(([category, amountCents]) => ({ category, amountCents }))
          .sort(
            (a, b) =>
              b.amountCents - a.amountCents ||
              a.category.localeCompare(b.category),
          ),
      };
    },
  };
}

export type TransactionService = ReturnType<typeof createTransactionService>;
