import { attachDatabasePool } from "@vercel/functions";
import type { Express } from "express";
import { MongoClient } from "mongodb";
import { createApp } from "./app";
import { loadConfig } from "./config";
import { ensureIndexes, getCollections } from "./db";
import { createLogger } from "./logger";
import { migrate } from "./migrations";

async function start(): Promise<Express> {
  const config = loadConfig();
  const log = createLogger(config.logLevel);
  const client = new MongoClient(config.mongoUri, {
    serverSelectionTimeoutMS: 10_000,
    maxPoolSize: 10,
    maxIdleTimeMS: 60_000,
  });
  try {
    await client.connect();
    const db = client.db(config.mongoDb);
    const collections = getCollections(db);
    await ensureIndexes(collections);
    await migrate(collections, log, config.deployment);
    log.info({ database: config.mongoDb }, "connected");
    // Lets Vercel close idle connections before it suspends an instance.
    attachDatabasePool(client);
    return createApp({ db, config, log });
  } catch (err) {
    await client.close();
    throw err;
  }
}

/** Kept on globalThis so that reloading code in development does not open another connection. */
const store = globalThis as typeof globalThis & {
  financeTrackerApp?: Promise<Express>;
};

/** The app for this process, started on first use. A failed start is tried again next time. */
export function getApp(): Promise<Express> {
  store.financeTrackerApp ??= start().catch((err: unknown) => {
    store.financeTrackerApp = undefined;
    throw err;
  });
  return store.financeTrackerApp;
}
