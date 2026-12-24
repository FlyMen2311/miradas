import { vi } from 'vitest';
import {
  Unavailable,
  VISIBILITY_STORE,
  type VisibilityStore,
} from '../src/modules/encounters/application/ports';
import { NoticesTimer } from '../src/modules/notices/adapters/notices-timer';
import { HoldCoincidences } from '../src/modules/notices/application/hold-coincidences';
import { SendDue } from '../src/modules/notices/application/send-due';
import { type Account, startMeetingApp } from './meeting-app';
import { startPushServices } from './push-services';

/** The API with Google and Apple on this machine, and its notices sent only when the test says. */
export async function startTellingApp() {
  const push = await startPushServices();
  const api = await startMeetingApp(push.config);
  api.app.get(NoticesTimer, { strict: false }).onApplicationShutdown();
  let together: string[][] = [];
  let answers = true;
  api.app.get<VisibilityStore>(VISIBILITY_STORE, { strict: false }).togetherNow = async (pairs) => {
    if (!answers) throw new Unavailable('test');
    return pairs.map((pair) => together.some((those) => pair.every((id) => those.includes(id))));
  };
  const run = () => {
    // The database has its own clock, a little ahead of one that a test has stopped.
    if (vi.isFakeTimers()) vi.setSystemTime(Date.now() + 2_000);
    return api.app.get(SendDue, { strict: false }).execute();
  };
  return {
    ...api,
    push,
    run,
    hold: () => api.app.get(HoldCoincidences, { strict: false }).execute(),
    /** Who is beside whom from now on. */
    beside: (...people: Account[][]) => {
      together = people.map((those) => those.map(({ userId }) => userId));
    },
    positions: (answer: boolean) => {
      answers = answer;
    },
    register: (who: Account, token: string, platform = 'android') =>
      api.send(who, 'PUT', '/me/phone', { platform, token }),
    /** What reaches that phone when what is due is sent: its texts, and `-` for each one taken away. */
    async told(token: string): Promise<string[]> {
      // Nothing would reach one that a test has misspelt, and it would seem right.
      const { rowCount } = await api.db.query('select from phone where token = $1', [token]);
      if (rowCount !== 1) throw new Error(`No phone is called ${token}`);
      push.received.length = 0;
      await run();
      return push.received
        .filter((one) => one.token === token)
        .map(({ text, data }) => text ?? `-${data.withdraw}`);
    },
    async pending(): Promise<number> {
      const { rows } = await api.db.query('select count(*)::int as n from notice');
      return rows[0].n;
    },
    async stop() {
      await api.stop();
      await push.stop();
    },
  };
}
