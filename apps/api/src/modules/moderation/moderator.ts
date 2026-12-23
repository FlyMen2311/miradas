import { Client } from 'pg';
import { loadConfig } from '../../config/env';
import { openDatabase } from '../../db/database';
import { DrizzleModerators } from './adapters/drizzle-moderators';

const USE = 'node dist/modules/moderation/moderator.js add|remove <address of the account>';

const say = (text: string) => process.stdout.write(`${text}\n`);

/** Written here; the text of any other error can carry the values of a query. */
class Told extends Error {}

/** The only way to let someone moderate, or to stop them: nobody can from the web (spec 007, research D3). */
async function main([what, email]: string[]) {
  if ((what !== 'add' && what !== 'remove') || !email) throw new Told(USE);
  const config = loadConfig();
  const client = new Client({ connectionString: config.DATABASE_URL });
  try {
    await client.connect();
    const moderators = new DrizzleModerators(openDatabase(client), config);
    if (what === 'remove') {
      say((await moderators.withdraw(email)) ? 'Done.' : 'That account did not moderate.');
      return;
    }
    const address = await moderators.authorize(email);
    if (!address) throw new Told('There is no account with that address.');
    say('Put this in an authenticator app. It is shown only now:');
    say(address);
  } finally {
    await client.end();
  }
}

main(process.argv.slice(2)).catch((error: unknown) => {
  say(error instanceof Told ? error.message : 'It could not be done. Check the database.');
  process.exit(1);
});
