/**
 * Development entry point. Without MONGODB_URI it starts a throwaway MongoDB
 * and fills it with a demo account. The production build never includes this file.
 */
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { existsSync } from 'node:fs';
import { loadConfig } from './src/config';
import { createLogger } from './src/logger';
import { seedDemo } from './src/seed';
import { startServer } from './src/server';

async function main() {
  if (existsSync('server/.env')) process.loadEnvFile('server/.env');
  const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: 'development' };
  const temporary = !env.MONGODB_URI;
  if (temporary) {
    const mongo = await MongoMemoryServer.create();
    env.MONGODB_URI = mongo.getUri();
  }

  const config = loadConfig(env);
  const log = createLogger(config.logLevel);
  if (temporary) {
    const demo = await seedDemo(config);
    log.warn('Using a temporary database. Everything in it is lost when this process stops.');
    log.info(`Demo account: ${demo.email} / ${demo.password}`);
  }
  await startServer(config, log);
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
