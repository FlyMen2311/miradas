import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, lt } from 'drizzle-orm';
import { CONFIG, type Config } from '../../../config/env';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { moderationSession, moderator, user } from '../../../db/schema';
import { decrypt, encrypt } from '../../../encryption';
import { fingerprint } from '../../identity/fingerprint';
import type { Moderators } from '../application/ports';
import { newSecret, setupAddress } from './totp';

@Injectable()
export class DrizzleModerators implements Moderators {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(CONFIG) private readonly config: Pick<Config, 'IDENTITY_HASH_KEY'>,
  ) {}

  /** What to type into an authenticator app, shown once; null if there is no such account. Again, a new one. */
  async authorize(email: string): Promise<string | null> {
    const [account] = await this.db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, email.toLowerCase()));
    if (!account) return null;
    const secret = newSecret();
    const totpSecret = encrypt(this.config.IDENTITY_HASH_KEY, 'totp', secret);
    // First out of it: what was open with the previous one is closed with it.
    await this.db.transaction(async (tx) => {
      await tx.delete(moderator).where(eq(moderator.person, account.id));
      await tx.insert(moderator).values({ person: account.id, totpSecret });
    });
    return setupAddress(secret);
  }

  /** Their open sessions go with it. */
  async withdraw(email: string): Promise<boolean> {
    const people = this.db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, email.toLowerCase()));
    const gone = await this.db.delete(moderator).where(eq(moderator.person, people)).returning();
    return gone.length > 0;
  }

  async secret(person: string): Promise<string | null> {
    const [row] = await this.db
      .select({ secret: moderator.totpSecret })
      .from(moderator)
      .where(eq(moderator.person, person));
    return row ? decrypt(this.config.IDENTITY_HASH_KEY, 'totp', row.secret) : null;
  }

  async spend(person: string, period: number): Promise<boolean> {
    const spent = await this.db
      .update(moderator)
      .set({ lastPeriod: period })
      .where(and(eq(moderator.person, person), lt(moderator.lastPeriod, period)))
      .returning({ person: moderator.person });
    return spent.length > 0;
  }

  async openSession(person: string, session: string, expiresAt: Date): Promise<void> {
    await this.db
      .insert(moderationSession)
      .values({ hash: this.hash(session), moderator: person, expiresAt });
  }

  async whose(session: string, now: Date): Promise<string | null> {
    const [row] = await this.db
      .select({ person: moderationSession.moderator })
      .from(moderationSession)
      .where(
        and(eq(moderationSession.hash, this.hash(session)), gt(moderationSession.expiresAt, now)),
      );
    return row?.person ?? null;
  }

  async closeSession(session: string): Promise<void> {
    await this.db.delete(moderationSession).where(eq(moderationSession.hash, this.hash(session)));
  }

  private hash = (session: string) =>
    fingerprint(this.config.IDENTITY_HASH_KEY, `moderation-session:${session}`);
}
