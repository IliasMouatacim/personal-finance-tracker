import { ObjectId, type Filter } from 'mongodb';
import { dateToDay, dayToDate, monthRange, monthsEndingAt } from '../../../shared/dates';
import type {
  TransactionFilter,
  TransactionInput,
  TransactionListQuery,
} from '../../../shared/schemas';
import type { Summary, Transaction, TransactionPage } from '../../../shared/types';
import type { Collections, TransactionDoc, WithObjectId } from '../db';
import { notFound } from '../errors';

const TREND_MONTHS = 6;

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
    type: input.type,
    category: input.category,
    date: dayToDate(input.date),
  };
}

function buildFilter(userId: string, f: TransactionFilter): Filter<TransactionDoc> {
  const filter: Filter<TransactionDoc> = { userId };
  if (f.month) {
    const { start, end } = monthRange(f.month);
    filter.date = { $gte: start, $lt: end };
  }
  if (f.type) filter.type = f.type;
  if (f.category) filter.category = f.category;
  if (f.q) {
    filter.description = { $regex: f.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  }
  return filter;
}

/** An id that cannot exist is simply not found. */
function ownedBy(userId: string, id: string): Filter<TransactionDoc> {
  if (!/^[0-9a-f]{24}$/i.test(id)) throw notFound('Transaction');
  return { _id: new ObjectId(id), userId };
}

export function createTransactionService({ transactions }: Collections) {
  const newestFirst = { date: -1, _id: -1 } as const;

  return {
    async list(userId: string, query: TransactionListQuery): Promise<TransactionPage> {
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

    async *stream(userId: string, filter: TransactionFilter): AsyncGenerator<Transaction> {
      for await (const doc of transactions.find(buildFilter(userId, filter)).sort(newestFirst)) {
        yield toTransaction(doc);
      }
    },

    async create(userId: string, input: TransactionInput): Promise<Transaction> {
      const doc = { userId, ...toFields(input), createdAt: new Date() };
      const { insertedId } = await transactions.insertOne(doc);
      return toTransaction({ ...doc, _id: insertedId });
    },

    async update(userId: string, id: string, input: TransactionInput): Promise<Transaction> {
      const doc = await transactions.findOneAndUpdate(
        ownedBy(userId, id),
        { $set: { ...toFields(input), updatedAt: new Date() } },
        { returnDocument: 'after' },
      );
      if (!doc) throw notFound('Transaction');
      return toTransaction(doc);
    },

    async remove(userId: string, id: string): Promise<void> {
      const { deletedCount } = await transactions.deleteOne(ownedBy(userId, id));
      if (deletedCount === 0) throw notFound('Transaction');
    },

    async summarize(userId: string, month: string): Promise<Summary> {
      const months = monthsEndingAt(month, TREND_MONTHS);
      const start = monthRange(months[0]).start;
      const { start: monthStart, end } = monthRange(month);
      const sum = { $sum: '$amountCents' };

      const [allTime, byMonth, byCategory] = await Promise.all([
        transactions
          .aggregate<{ _id: string; total: number }>([
            { $match: { userId } },
            { $group: { _id: '$type', total: sum } },
          ])
          .toArray(),
        transactions
          .aggregate<{ _id: { month: string; type: string }; total: number }>([
            { $match: { userId, date: { $gte: start, $lt: end } } },
            {
              $group: {
                _id: {
                  month: { $dateToString: { date: '$date', format: '%Y-%m' } },
                  type: '$type',
                },
                total: sum,
              },
            },
          ])
          .toArray(),
        transactions
          .aggregate<{ _id: string; total: number }>([
            { $match: { userId, type: 'expense', date: { $gte: monthStart, $lt: end } } },
            { $group: { _id: '$category', total: sum } },
            { $sort: { total: -1, _id: 1 } },
          ])
          .toArray(),
      ]);

      const allTimeOf = (type: string) => allTime.find((r) => r._id === type)?.total ?? 0;
      const totalOf = (m: string, type: string) =>
        byMonth.find((r) => r._id.month === m && r._id.type === type)?.total ?? 0;

      return {
        month,
        incomeCents: totalOf(month, 'income'),
        expenseCents: totalOf(month, 'expense'),
        balanceCents: allTimeOf('income') - allTimeOf('expense'),
        spendingByCategory: byCategory.map((r) => ({ category: r._id, amountCents: r.total })),
        trend: months.map((m) => ({
          month: m,
          incomeCents: totalOf(m, 'income'),
          expenseCents: totalOf(m, 'expense'),
        })),
      };
    },
  };
}

export type TransactionService = ReturnType<typeof createTransactionService>;
