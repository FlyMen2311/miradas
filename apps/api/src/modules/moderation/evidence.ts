import { eq } from 'drizzle-orm';
import { Client } from 'pg';
import { loadConfig } from '../../config/env';
import { openDatabase } from '../../db/database';
import { keptEvidence } from '../../db/schema';
import { aesSeal } from './adapters/aes-seal';

const USE = 'node dist/modules/moderation/evidence.js <identifier> > file.json';

/** The proof as it goes to the authorities, person included: only for whoever runs the server (spec 007, D9). */
async function main([id = '']: string[]) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return fail(USE);
  const config = loadConfig();
  const client = new Client({ connectionString: config.DATABASE_URL });
  try {
    await client.connect();
    const [row] = await openDatabase(client)
      .select({ content: keptEvidence.content })
      .from(keptEvidence)
      .where(eq(keptEvidence.id, id));
    if (!row) return fail('There is no such evidence.');
    process.stdout.write(aesSeal(config.IDENTITY_HASH_KEY, 'evidence').open(row.content));
  } finally {
    await client.end();
  }
}

function fail(why: string) {
  process.stderr.write(`${why}\n`);
  process.exitCode = 1;
}

// Not why: an error's own text can carry the values of a query.
main(process.argv.slice(2)).catch(() => fail('It could not be read. Check the database.'));
