import { defineConfig } from 'drizzle-kit';

// `pnpm db:generate` writes the SQL of a schema change into drizzle/; merged migrations are never edited (principle V).
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
});
