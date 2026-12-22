import { MongoClient } from 'mongodb';
import { createApp } from './app';
import type { Config } from './config';
import { ensureIndexes, getCollections } from './db';
import type { Logger } from './logger';
import { migrate } from './migrations';

const SHUTDOWN_GRACE_MS = 10_000;

/** Connects, upgrades the data, and only then accepts traffic. */
export async function startServer(config: Config, log: Logger): Promise<void> {
  const client = new MongoClient(config.mongoUri, { serverSelectionTimeoutMS: 10_000 });
  await client.connect();
  const db = client.db(config.mongoDb);
  const collections = getCollections(db);
  await ensureIndexes(collections);
  await migrate(collections, log);

  const server = createApp({ db, config, log }).listen(config.port, (err?: Error) => {
    if (err) {
      log.fatal({ err }, 'could not listen');
      process.exit(1);
    }
    log.info({ port: config.port }, 'API listening');
  });

  let stopping = false;
  const shutdown = (signal: string) => {
    if (stopping) return;
    stopping = true;
    log.info({ signal }, 'shutting down');
    setTimeout(() => process.exit(1), SHUTDOWN_GRACE_MS).unref();
    // Finish requests in flight before closing the database under them.
    server.close(async () => {
      await client.close();
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
