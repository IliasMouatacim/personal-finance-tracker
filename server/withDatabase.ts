/**
 * Runs a Next.js command, such as `dev`, with a database. Without MONGODB_URI
 * it starts a throwaway MongoDB and fills it with a demo account.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { DEFAULT_DATABASE } from "./src/config";
import { seedDemo } from "./src/seed";

async function main() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");

  let mongo: MongoMemoryServer | undefined;
  if (!process.env.MONGODB_URI) {
    mongo = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongo.getUri();
    const demo = await seedDemo(
      mongo.getUri(),
      process.env.MONGODB_DB ?? DEFAULT_DATABASE,
    );
    console.log(
      "Using a temporary database. Everything in it is lost when this stops.",
    );
    console.log(`Demo account: ${demo.email} / ${demo.password}`);
  }

  const next = require.resolve("next/dist/bin/next");
  const child = spawn(process.execPath, [next, ...process.argv.slice(2)], {
    stdio: "inherit",
  });
  // Ctrl+C reaches the child by itself; stay alive until it has finished.
  process.on("SIGINT", () => {});
  process.on("SIGTERM", () => child.kill("SIGTERM"));
  child.on("exit", async (code) => {
    await mongo?.stop();
    process.exit(code ?? 0);
  });
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
