import { describe, expect, it } from "vitest";
import { entry, useApp } from "./harness";

describe("monthly budgets", () => {
  const { signUp } = useApp();

  it("keeps one limit per category and month, and counts that month’s spending", async () => {
    const { agent } = await signUp();
    const set = (path: string, limitCents: number) =>
      agent.put(`/api/v1/budgets/${path}`).send({ limitCents });
    await set("2026-03/Food", 100).expect(204);
    await set("2026-03/Food", 250).expect(204);
    await set("2026-04/Food", 900).expect(204);
    await agent
      .post("/api/v1/transactions")
      .send(entry({ amountCents: 300 }))
      .expect(201);
    await agent
      .post("/api/v1/transactions")
      .send(entry({ amountCents: 40, date: "2026-04-01" }))
      .expect(201);
    await agent
      .post("/api/v1/transactions")
      .send(entry({ type: "income", category: "Other" }))
      .expect(201);

    const march = "/api/v1/budgets?month=2026-03";
    expect((await agent.get(march)).body).toEqual([
      { category: "Food", month: "2026-03", limitCents: 250, spentCents: 300 },
    ]);

    await set("2026-03/Salary", 1).expect(400);
    await set("2026-13/Food", 1).expect(400);
    await set("2026-03/Food", 0).expect(400);
    await agent.get("/api/v1/budgets").expect(400);

    const stranger = await signUp();
    expect((await stranger.agent.get(march)).body).toEqual([]);
    await stranger.agent.delete("/api/v1/budgets/2026-03/Food").expect(204);
    expect((await agent.get(march)).body).toHaveLength(1);

    await agent.delete("/api/v1/budgets/2026-03/Food").expect(204);
    expect((await agent.get(march)).body).toEqual([]);
    expect(
      (await agent.get("/api/v1/budgets?month=2026-04")).body,
    ).toHaveLength(1);
  });
});

describe("savings goals", () => {
  const { signUp } = useApp();

  it("records simultaneous contributions exactly and privately", async () => {
    const { agent } = await signUp();
    const { body: goal } = await agent
      .post("/api/v1/goals")
      .send({ name: "  Trip ", targetCents: 100000 })
      .expect(201);
    expect(goal).toEqual({
      id: expect.any(String),
      name: "Trip",
      targetCents: 100000,
      savedCents: 0,
    });

    const url = `/api/v1/goals/${goal.id}`;
    const add = (amountCents: number, who = agent) =>
      who.post(`${url}/contributions`).send({ amountCents });
    await Promise.all([add(10).expect(200), add(20).expect(200)]);
    await add(-5).expect(400);
    await add(0.5).expect(400);

    const stranger = await signUp();
    await add(99, stranger.agent).expect(404);
    await stranger.agent.delete(url).expect(404);
    expect((await agent.get("/api/v1/goals")).body).toEqual([
      { ...goal, savedCents: 30 },
    ]);
    // Goals are a record of savings, not entries.
    expect((await agent.get("/api/v1/transactions")).body.total).toBe(0);

    await agent.delete(url).expect(204);
    await agent.delete(url).expect(404);
    await agent.delete("/api/v1/goals/not-an-id").expect(404);
    await agent
      .post("/api/v1/goals")
      .send({ name: " ", targetCents: 1 })
      .expect(400);
  });
});
