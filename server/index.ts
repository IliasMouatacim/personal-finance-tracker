import { existsSync } from 'node:fs';
import { loadConfig } from './src/config';
import { createLogger } from './src/logger';
import { startServer } from './src/server';

if (existsSync('server/.env')) process.loadEnvFile('server/.env');

async function main() {
  const config = loadConfig();
  await startServer(config, createLogger(config.logLevel));
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
