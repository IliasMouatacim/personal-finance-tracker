import { randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
import request from 'supertest';
import { afterAll, beforeAll, inject } from 'vitest';
import type { TransactionInput } from '../../shared/schemas';
import { createApp } from '../src/app';
import type { Config } from '../src/config';
import { ensureIndexes, getCollections, type Collections } from '../src/db';
import { createLogger } from '../src/logger';

export const PASSWORD = 'correct horse battery';
export const log = createLogger('silent');

/** Gives a test file its own database and app. */
export function useApp(overrides: Partial<Config> = {}) {
  const mongoUri = inject('mongoUri');
  const client = new MongoClient(mongoUri);
  const db = client.db(`test-${randomUUID()}`);
  const collections: Collections = getCollections(db);
  const app = createApp({
    db,
    log,
    config: {
      port: 0,
      mongoUri,
      mongoDb: db.databaseName,
      logLevel: 'silent',
      trustProxy: 1,
      sessionTtlMs: 60_000,
      secureCookies: false,
      rateLimits: false,
      ...overrides,
    },
  });

  beforeAll(() => ensureIndexes(collections));
  afterAll(async () => {
    await db.dropDatabase();
    await client.close();
  });

  /** A browser-like client that keeps cookies and sends the app's header. */
  const visitor = () => request.agent(app).set('X-Requested-With', 'test');

  async function signUp(email = `${randomUUID()}@example.com`) {
    const agent = visitor();
    await agent.post('/api/v1/auth/register').send({ email, password: PASSWORD }).expect(201);
    return { agent, email };
  }

  return { app, client, collections, visitor, signUp };
}

export function entry(overrides: Partial<TransactionInput> = {}): TransactionInput {
  return {
    description: 'Groceries',
    amountCents: 1250,
    type: 'expense',
    category: 'Food',
    date: '2026-03-15',
    ...overrides,
  };
}
