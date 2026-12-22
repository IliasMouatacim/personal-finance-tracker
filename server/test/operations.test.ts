import bcrypt from 'bcryptjs';
import { Db } from 'mongodb';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../src/config';
import { migrate } from '../src/migrations';
import { log, useApp } from './harness';

describe('configuration', () => {
  const MONGODB_URI = 'mongodb://localhost/x';

  it('refuses to start without a database instead of losing data in a temporary one', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(/MONGODB_URI is required/);
    expect(() => loadConfig({ MONGODB_URI: 'localhost' })).toThrow(/must start with/);
  });

  it('is secure when NODE_ENV is not set', () => {
    expect(loadConfig({ MONGODB_URI }).secureCookies).toBe(true);
    expect(loadConfig({ MONGODB_URI, NODE_ENV: 'development' }).secureCookies).toBe(false);
  });
});

describe('the database a deployment uses', () => {
  const databaseFor = (env: Record<string, string>) =>
    loadConfig({ MONGODB_URI: 'mongodb://localhost/x', ...env }).mongoDb;

  it('keeps previews away from production data', () => {
    expect(databaseFor({ VERCEL_ENV: 'production' })).toBe('finance-tracker');
    expect(databaseFor({ VERCEL_ENV: 'preview' })).toBe('finance-tracker-preview');
    expect(databaseFor({ VERCEL_ENV: 'preview', MONGODB_DB: 'chosen' })).toBe('chosen');
  });
});

describe('upgrading data from version 0.1', () => {
  const { visitor, collections } = useApp();

  it('converts amounts and emails, keeps collisions usable, and is repeatable', async () => {
    const password = await bcrypt.hash('old123', 4);
    const { insertedIds } = await collections.users.insertMany([
      { email: 'Old.User@Example.com', password },
      { email: 'Twin@example.com', password },
      { email: 'twin@example.com', password: await bcrypt.hash('other1', 4) },
    ]);
    const legacy = (amount: number) => ({
      userId: insertedIds[0].toString(),
      description: 'Legacy',
      amount,
      type: 'expense',
      category: 'Food',
      date: new Date('2026-03-15'),
      createdAt: new Date(),
    });
    await collections.transactions.insertMany([legacy(19.99), legacy(0.29), legacy(1.1)] as never);

    await migrate(collections, log);
    await migrate(collections, log);

    // The old short password still works, under either spelling of the email.
    const agent = visitor();
    await agent
      .post('/api/v1/auth/login')
      .send({ email: 'Old.User@example.com', password: 'old123' })
      .expect(200);
    const { body } = await agent.get('/api/v1/transactions').expect(200);
    expect(body.items.map((t: { amountCents: number }) => t.amountCents)).toEqual([110, 29, 1999]);
    expect(await collections.transactions.countDocuments({ amount: 19.99 } as object)).toBe(1);

    for (const [email, pass] of [
      ['Twin@example.com', 'old123'],
      ['twin@example.com', 'other1'],
    ]) {
      await visitor().post('/api/v1/auth/login').send({ email, password: pass }).expect(200);
    }
  });
});

describe('when the database fails', () => {
  const { app, visitor, collections } = useApp();

  it('reports not ready, answers 500, and hides the details', async () => {
    const down = new Error('connection to secret-host refused');
    vi.spyOn(Db.prototype, 'command').mockRejectedValue(down);
    vi.spyOn(collections.sessions.constructor.prototype, 'findOne').mockRejectedValue(down);
    try {
      await request(app).get('/api/health').expect(200);
      await request(app).get('/api/ready').expect(503);
      const res = await visitor().get('/api/v1/budgets').set('Cookie', 'session=x').expect(500);
      expect(res.body.error.code).toBe('internal');
      expect(res.text).not.toContain('secret-host');
    } finally {
      vi.restoreAllMocks();
    }
  });
});
