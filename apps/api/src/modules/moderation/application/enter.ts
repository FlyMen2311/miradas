import type { EntryCodes, Moderators } from './ports';

const CODE_MS = 2 * 60_000;
const SESSION_MS = 8 * 3_600_000;

/** The period of the second code, or null if it is wrong. */
export type CheckTotp = (secret: string, code: string, now: Date) => number | null;

type Random = { code: () => string; session: () => string };

/** The two steps to the reports: a code from one's own profile, and one from an authenticator (FR-001, research D3). */
export class Enter {
  constructor(
    private readonly moderators: Moderators,
    private readonly codes: EntryCodes,
    private readonly check: CheckTotp,
    private readonly random: Random,
    private readonly clock: () => Date,
  ) {}

  /** Null for whoever does not moderate. */
  async code(person: string): Promise<{ code: string; expiresAt: Date } | null> {
    if (!(await this.moderators.secret(person))) return null;
    const code = this.random.code();
    await this.codes.keep(code, person, CODE_MS);
    return { code, expiresAt: new Date(this.clock().getTime() + CODE_MS) };
  }

  /** The new session, or null without saying which of the two was wrong. The first code is spent in any case. */
  async open(code: string, second: string): Promise<{ session: string; seconds: number } | null> {
    const person = await this.codes.take(code);
    const secret = person && (await this.moderators.secret(person));
    if (!secret) return null;
    const now = this.clock();
    const period = this.check(secret, second, now);
    if (period === null || !(await this.moderators.spend(person, period))) return null;
    const session = this.random.session();
    await this.moderators.openSession(person, session, new Date(now.getTime() + SESSION_MS));
    return { session, seconds: SESSION_MS / 1_000 };
  }

  whose(session: string): Promise<string | null> {
    return this.moderators.whose(session, this.clock());
  }

  leave(session: string): Promise<void> {
    return this.moderators.closeSession(session);
  }
}
