import { MongoClient } from "mongodb";
import type { ExpenseCategory } from "../../shared/categories";
import { addMonths, monthOf, todayLocal } from "../../shared/dates";
import type { TransactionInput } from "../../shared/schemas";
import { getCollections } from "./db";
import { createPlanService } from "./services/plans";
import { createTransactionService } from "./services/transactions";
import { createUserService } from "./services/users";

const DEMO = { email: "demo@example.com", password: "demo-password" };

type Entry = [
  day: number,
  description: string,
  cents: number,
  type: TransactionInput["type"],
  category: string,
];

const EACH_MONTH: Entry[] = [
  [1, "Salary", 462000, "income", "Salary"],
  [1, "Rent", 145000, "expense", "Housing"],
  [3, "Weekly groceries", 9640, "expense", "Food"],
  [4, "Transit pass", 9600, "expense", "Transport"],
  [6, "Electricity", 7215, "expense", "Housing"],
  [9, "Dinner with Sam", 6480, "expense", "Food"],
  [11, "Weekly groceries", 10385, "expense", "Food"],
  [13, "Cinema", 2800, "expense", "Entertainment"],
  [16, "Pharmacy", 1890, "expense", "Healthcare"],
  [18, "Winter boots", 12900, "expense", "Shopping"],
  [19, "Weekly groceries", 8820, "expense", "Food"],
];

const BUDGETS: [ExpenseCategory, number][] = [
  ["Housing", 160000],
  ["Food", 34000],
  ["Transport", 12000],
  ["Shopping", 10000],
];

/** Development only: six months of believable entries, up to today. */
export async function seedDemo(mongoUri: string, database: string) {
  const client = new MongoClient(mongoUri);
  try {
    const collections = getCollections(client.db(database));
    const userId = (
      await createUserService(collections).register(DEMO.email, DEMO.password)
    )._id.toString();
    const transactions = createTransactionService(collections);
    const today = todayLocal();

    for (let ago = 5; ago >= 0; ago--) {
      const month = addMonths(monthOf(today), -ago);
      const entries: Entry[] =
        ago % 2 === 1
          ? [
              ...EACH_MONTH,
              [14, "Website for Lee", 65000, "income", "Freelance"],
            ]
          : EACH_MONTH;
      for (const [day, description, cents, type, category] of entries) {
        const date = `${month}-${String(day).padStart(2, "0")}`;
        if (date > today) continue;
        // Vary spending a little between months so the chart has a shape.
        const varies = type === "expense" && category !== "Housing";
        const amountCents = varies
          ? Math.round(cents * (1 + ((ago * 7) % 5) / 12))
          : cents;
        await transactions.create(userId, {
          description,
          amountCents,
          type,
          category,
          date,
        });
      }
    }

    const plans = createPlanService(collections);
    for (const [category, limit] of BUDGETS) {
      await plans.setBudget(userId, monthOf(today), category, limit);
    }
    const trip = await plans.createGoal(userId, {
      name: "Dream trip",
      targetCents: 150000,
    });
    await plans.contribute(userId, trip.id, 42000);
    return DEMO;
  } finally {
    await client.close();
  }
}
