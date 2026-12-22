import bcrypt from "bcryptjs";
import { Db } from "mongodb";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { loadConfig } from "../src/config";
import { migrate } from "../src/migrations";
import { entry, log, useApp } from "./harness";

describe("configuration", () => {
  const MONGODB_URI = "mongodb://localhost/x";

  it("refuses to start without a database instead of losing data in a temporary one", () => {
    expect(() => loadConfig({ NODE_ENV: "production" })).toThrow(
      /MONGODB_URI is required/,
    );
    expect(() => loadConfig({ MONGODB_URI: "localhost" })).toThrow(
      /must start with/,
    );
  });

  it("is secure when NODE_ENV is not set", () => {
    expect(loadConfig({ MONGODB_URI }).secureCookies).toBe(true);
    expect(
      loadConfig({ MONGODB_URI, NODE_ENV: "development" }).secureCookies,
    ).toBe(false);
  });
});

describe("the database a deployment uses", () => {
  const databaseFor = (env: Record<string, string>) =>
    loadConfig({ MONGODB_URI: "mongodb://localhost/x", ...env }).mongoDb;

  it("keeps previews away from production data", () => {
    expect(databaseFor({ VERCEL_ENV: "production" })).toBe("finance-tracker");
    expect(databaseFor({ VERCEL_ENV: "preview" })).toBe(
      "finance-tracker-preview",
    );
    expect(databaseFor({ VERCEL_ENV: "preview", MONGODB_DB: "chosen" })).toBe(
      "chosen",
    );
  });
});

describe("data shared with the first version of Ledger", () => {
  const { visitor, collections } = useApp();
  const password = bcrypt.hashSync("old123", 4);

  /** The documents exactly as that version writes them. */
  async function firstVersionAccount(email: string) {
    const { insertedId } = await collections.users.insertOne({
      email,
      password,
    });
    const userId = insertedId.toString();
    const createdAt = new Date();
    const spent = (amount: number, date: string) => ({
      userId,
      description: "Lunch",
      amount,
      type: "expense",
      category: "Food",
      date: new Date(date),
      createdAt,
    });
    await collections.transactions.insertMany([
      spent(19.99, "2026-03-15"),
      spent(0.29, "2026-03-14"),
      spent(1.1, "2026-03-13T22:10:00Z"),
    ] as never);
    await collections.budgets.insertOne({
      userId,
      category: "Food",
      month: "2026-03",
      limit: 80.1,
      createdAt,
    } as never);
    await collections.goals.insertOne({
      userId,
      name: "Trip",
      target: 1500,
      saved: 0.1 + 0.2,
      createdAt,
    } as never);
    return userId;
  }

  async function signIn(email: string) {
    const agent = visitor();
    await agent
      .post("/api/v1/auth/login")
      .send({ email, password: "old123" })
      .expect(200);
    return agent;
  }

  it("shows everything it saved, to the cent, with the old password", async () => {
    await firstVersionAccount("Old.User@Example.com");
    await migrate(collections, log);
    await migrate(collections, log);

    const agent = await signIn("old.user@example.com");
    const list = await agent.get("/api/v1/transactions").expect(200);
    expect(
      list.body.items.map((t: { amountCents: number }) => t.amountCents),
    ).toEqual([1999, 29, 110]);
    expect((await agent.get("/api/v1/budgets?month=2026-03")).body).toEqual([
      {
        category: "Food",
        month: "2026-03",
        limitCents: 8010,
        spentCents: 2138,
      },
    ]);
    expect((await agent.get("/api/v1/goals")).body).toMatchObject([
      { name: "Trip", targetCents: 150000, savedCents: 30 },
    ]);
  });

  it("survives going back to it and forward again", async () => {
    const userId = await firstVersionAccount("back@example.com");
    await migrate(collections, log, "first-deploy");
    const agent = await signIn("back@example.com");

    // What this version saves, the first one can read.
    await agent
      .post("/api/v1/transactions")
      .send(entry({ amountCents: 1234 }))
      .expect(201);
    await agent
      .put("/api/v1/budgets/2026-04/Food")
      .send({ limitCents: 5050 })
      .expect(204);
    const [goal] = (await agent.get("/api/v1/goals")).body;
    await agent
      .post(`/api/v1/goals/${goal.id}/contributions`)
      .send({ amountCents: 70 })
      .expect(200);
    expect(
      await collections.transactions.countDocuments({ userId, amount: 12.34 }),
    ).toBe(1);
    expect(
      await collections.budgets.countDocuments({ userId, limit: 50.5 }),
    ).toBe(1);
    expect(await collections.goals.countDocuments({ userId, saved: 1 })).toBe(
      1,
    );

    // The first version changes dollars only; the next deployment picks that up.
    await collections.transactions.updateOne(
      { userId, amount: 12.34 },
      { $set: { amount: 99.95 } },
    );
    await collections.goals.updateOne({ userId }, { $inc: { saved: 5 } });
    await migrate(collections, log, "first-deploy");
    expect(
      await collections.transactions.countDocuments({
        userId,
        amountCents: 9995,
      }),
    ).toBe(0);
    await migrate(collections, log, "second-deploy");
    expect(
      await collections.transactions.countDocuments({
        userId,
        amountCents: 9995,
      }),
    ).toBe(1);
    expect((await agent.get("/api/v1/goals")).body[0].savedCents).toBe(600);
  });

  it("keeps two accounts whose emails differ only in case usable", async () => {
    await collections.users.insertMany([
      { email: "Twin@example.com", password },
      { email: "twin@example.com", password: await bcrypt.hash("other1", 4) },
    ]);
    await migrate(collections, log);
    await signIn("Twin@example.com");
    await visitor()
      .post("/api/v1/auth/login")
      .send({ email: "twin@example.com", password: "other1" })
      .expect(200);
  });
});

describe("when the database fails", () => {
  const { app, visitor, collections } = useApp();

  it("reports unhealthy, answers 500, and hides the details", async () => {
    const down = new Error("connection to secret-host refused");
    vi.spyOn(Db.prototype, "command").mockRejectedValue(down);
    vi.spyOn(
      collections.sessions.constructor.prototype,
      "findOne",
    ).mockRejectedValue(down);
    try {
      await request(app).get("/api/health").expect(503);
      const res = await visitor()
        .get("/api/v1/goals")
        .set("Cookie", "session=x")
        .expect(500);
      expect(res.body.error.code).toBe("internal");
      expect(res.text).not.toContain("secret-host");
    } finally {
      vi.restoreAllMocks();
    }
  });
});
