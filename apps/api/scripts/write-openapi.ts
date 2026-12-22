// Writes the API's OpenAPI document to openapi.json, the source of the generated client (principle VI).
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp, openApiDocument } from '../src/app';
import { testConfig } from '../test/config';

async function main() {
  // Nothing is reached: documenting makes no query, sends no mail and stores nothing.
  const app = await createApp(testConfig());
  const document = openApiDocument(app);
  writeFileSync(resolve(__dirname, '../openapi.json'), `${JSON.stringify(document, null, 2)}\n`);
  await app.close();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
