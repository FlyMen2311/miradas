// Writes the API's OpenAPI document to openapi.json, the source of the generated client (principle VI).
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp, openApiDocument } from '../src/app';

async function main() {
  // The database is never reached: the pool connects on the first query, and documenting makes none.
  const app = await createApp({
    DATABASE_URL: 'postgres://unused@127.0.0.1:1/unused',
    PORT: 3100,
    HOST: '127.0.0.1',
  });
  const document = openApiDocument(app);
  writeFileSync(resolve(__dirname, '../openapi.json'), `${JSON.stringify(document, null, 2)}\n`);
  await app.close();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
