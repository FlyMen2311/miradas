import { createApp } from './app';
import { loadConfig } from './config/env';
import { migrateDatabase } from './db/database';

async function main() {
  const config = loadConfig();
  await migrateDatabase(config.DATABASE_URL);
  const app = await createApp(config);
  await app.listen(config.PORT, config.HOST);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
