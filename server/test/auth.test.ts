import request from "supertest";
import { describe, expect, it } from "vitest";
import { entry, PASSWORD, useApp } from "./harness";

describe("auth", () => {
  const { app, collections, visitor, signUp } = useApp();

  it("registers, stores no plain password or token, and keeps the session", async () => {
    const agent = visitor();
    const res = await agent
      .post("/api/v1/auth/register")
      .send({ email: "  New.Person@Example.com ", password: PASSWORD })
      .expect(201);
    expect(res.body.email).toBe("new.person@example.com");
    expect(JSON.stringify(res.body)).not.toContain("password");

    const cookie = res.headers["set-cookie"][0];
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    const token = /session=([^;]+)/.exec(cookie)![1];
    expect(await collections.sessions.findOne({ _id: token })).toBeNull();
    const user = await collections.users.findOne({
      email: "new.person@example.com",
    });
    expect(user!.password).toMatch(/^\$2[aby]\$12\$/);

    const me = await agent.get("/api/v1/auth/me").expect(200);
    expect(me.body.email).toBe("new.person@example.com");
  });

  it("lets only one of two simultaneous sign-ups with an email succeed", async () => {
    const body = { email: "race@example.com", password: PASSWORD };
    const results = await Promise.all([
      visitor().post("/api/v1/auth/register").send(body),
      visitor().post("/api/v1/auth/register").send(body),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it.each([
    [{ email: "nope", password: PASSWORD }, "email"],
    [{ email: "a@example.com", password: "short" }, "password"],
    [{ email: "a@example.com", password: "é".repeat(40) }, "password"],
    [{ email: { $ne: null }, password: PASSWORD }, "email"],
  ])("refuses to register %j", async (body, field) => {
    const res = await visitor()
      .post("/api/v1/auth/register")
      .send(body)
      .expect(400);
    expect(res.body.error.fields).toHaveProperty(field);
  });

  it("signs in whatever the letter case, and gives one answer for every mismatch", async () => {
    const { email } = await signUp("casey@example.com");
    await visitor()
      .post("/api/v1/auth/login")
      .send({ email: "Casey@Example.com", password: PASSWORD })
      .expect(200);

    const wrong = await visitor()
      .post("/api/v1/auth/login")
      .send({ email, password: "wrong password" })
      .expect(401);
    const unknown = await visitor()
      .post("/api/v1/auth/login")
      .send({ email: "ghost@example.com", password: "wrong password" })
      .expect(401);
    expect(wrong.body.error.message).toBe(unknown.body.error.message);
  });

  it("refuses query operators in place of credentials", async () => {
    await signUp("target@example.com");
    await visitor()
      .post("/api/v1/auth/login")
      .send({ email: { $gt: "" }, password: PASSWORD })
      .expect(400);
    await visitor()
      .post("/api/v1/auth/login")
      .send({ email: "target@example.com", password: { $gt: "" } })
      .expect(400);
  });

  it("revokes the session on the server at sign-out", async () => {
    const { agent, email } = await signUp();
    const login = await visitor()
      .post("/api/v1/auth/login")
      .send({ email, password: PASSWORD })
      .expect(200);
    const stolen = login.headers["set-cookie"][0].split(";")[0];
    const useStolen = () =>
      request(app).get("/api/v1/auth/me").set("Cookie", stolen);

    await useStolen().expect(200);
    await request(app)
      .post("/api/v1/auth/logout")
      .set("X-Requested-With", "test")
      .set("Cookie", stolen)
      .expect(204);
    await useStolen().expect(401);
    await agent.get("/api/v1/auth/me").expect(200);
  });

  it("rejects an expired session before the database sweeps it", async () => {
    const { agent } = await signUp("expired@example.com");
    const user = await collections.users.findOne({
      email: "expired@example.com",
    });
    await collections.sessions.updateMany(
      { userId: user!._id.toString() },
      { $set: { expiresAt: new Date(Date.now() - 1) } },
    );
    await agent.get("/api/v1/auth/me").expect(401);
  });

  it("changes the password and signs out every other device", async () => {
    const { agent, email } = await signUp();
    const other = visitor();
    await other
      .post("/api/v1/auth/login")
      .send({ email, password: PASSWORD })
      .expect(200);

    const refused = await agent
      .post("/api/v1/auth/password")
      .send({
        currentPassword: "not it at all",
        newPassword: "a brand new password",
      })
      .expect(400);
    expect(refused.body.error.fields).toHaveProperty("currentPassword");

    await agent
      .post("/api/v1/auth/password")
      .send({ currentPassword: PASSWORD, newPassword: "a brand new password" })
      .expect(204);
    await agent.get("/api/v1/auth/me").expect(200);
    await other.get("/api/v1/auth/me").expect(401);
    await visitor()
      .post("/api/v1/auth/login")
      .send({ email, password: PASSWORD })
      .expect(401);
  });

  it("deletes the account and all of its data, and nobody else’s", async () => {
    const { agent, email } = await signUp();
    const bystander = await signUp();
    await agent.post("/api/v1/transactions").send(entry()).expect(201);
    await agent
      .put("/api/v1/budgets/2026-03/Food")
      .send({ limitCents: 100 })
      .expect(204);
    await agent
      .post("/api/v1/goals")
      .send({ name: "Trip", targetCents: 100 })
      .expect(201);
    await bystander.agent
      .post("/api/v1/transactions")
      .send(entry())
      .expect(201);
    const userId = (await collections.users.findOne({ email }))!._id.toString();

    await agent
      .delete("/api/v1/auth/account")
      .send({ password: "wrong password" })
      .expect(400);
    await agent
      .delete("/api/v1/auth/account")
      .send({ password: PASSWORD })
      .expect(204);

    expect(await collections.users.findOne({ email })).toBeNull();
    expect(await collections.transactions.countDocuments({ userId })).toBe(0);
    expect(await collections.budgets.countDocuments({ userId })).toBe(0);
    expect(await collections.goals.countDocuments({ userId })).toBe(0);
    expect(await collections.sessions.countDocuments({ userId })).toBe(0);
    const left = await bystander.agent.get("/api/v1/transactions").expect(200);
    expect(left.body.total).toBe(1);
  });
});

describe("request protection", () => {
  const { app, visitor, signUp } = useApp({ secureCookies: true });

  it("uses a Secure, host-locked cookie in production", async () => {
    const res = await visitor()
      .post("/api/v1/auth/register")
      .send({ email: "secure@example.com", password: PASSWORD })
      .expect(201);
    expect(res.headers["set-cookie"][0]).toMatch(/^__Host-session=.*Secure/);
  });

  it("refuses writes without the app header", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "a@example.com", password: PASSWORD })
      .expect(403);
    expect(res.body.error.code).toBe("forbidden");
  });

  it("never approves another origin", async () => {
    const res = await request(app)
      .options("/api/v1/transactions")
      .set("Origin", "https://evil.vercel.app")
      .set("Access-Control-Request-Method", "POST");
    expect(res.headers).not.toHaveProperty("access-control-allow-origin");
  });

  it("answers malformed and oversized requests without a 500", async () => {
    const post = () =>
      request(app)
        .post("/api/v1/auth/login")
        .set("X-Requested-With", "test")
        .set("Content-Type", "application/json");
    await post().send('{"email":').expect(400);
    await post()
      .send(JSON.stringify({ email: "x".repeat(20_000) }))
      .expect(413);
    await post().expect(400);
    await signUp();
    await request(app)
      .get("/api/v1/%ZZ")
      .expect((r) => expect(r.status).toBeLessThan(500));
  });

  it("serves health, no-store and a JSON 404", async () => {
    await request(app).get("/api/health").expect(200);
    const res = await request(app).get("/api/nope").expect(404);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.body.error.requestId).toBe(res.headers["x-request-id"]);
  });
});

describe("attempt limits", () => {
  const { visitor, signUp, collections } = useApp();

  it("slows password guessing on one account, even in parallel, and spares everyone else", async () => {
    const { email } = await signUp();
    const login = (password: string, as = email) =>
      visitor().post("/api/v1/auth/login").send({ email: as, password });

    // Successful sign-ins are not held against anyone.
    for (let i = 0; i < 11; i++) await login(PASSWORD).expect(200);

    const guesses = await Promise.all(
      Array.from({ length: 12 }, () => login("a wrong guess")),
    );
    expect(guesses.filter((r) => r.status === 401)).toHaveLength(10);
    expect(guesses.filter((r) => r.status === 429)).toHaveLength(2);
    const blocked = await login(PASSWORD, email.toUpperCase()).expect(429);
    expect(blocked.body.error.code).toBe("rate_limited");

    const other = await signUp();
    await login(PASSWORD, other.email).expect(200);
    expect(
      JSON.stringify(await collections.attempts.find().toArray()),
    ).not.toContain(email);

    // Once the window has passed, the count starts again.
    await collections.attempts.updateMany(
      {},
      { $set: { expiresAt: new Date(Date.now() - 1) } },
    );
    await login(PASSWORD).expect(200);
  });
});
