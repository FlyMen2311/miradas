import { randomUUID, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, lt, or, sql } from 'drizzle-orm';
import { CONFIG, type Config } from '../../../config/env';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import {
  appleToken,
  blockedIdentity,
  pendingAppleRevocation,
  pendingObjectDeletion,
  photo,
  photoCandidate,
  rateLimit,
  restriction,
  user,
  verification,
} from '../../../db/schema';
import { decrypt, encrypt } from '../../../encryption';
import { blockWaysIn } from '../../identity/blocks';
import { fingerprint } from '../../identity/fingerprint';
import type { AccountStore } from '../application/ports';

const ATTEMPTS = 5;
const suspendedForGood = and(eq(restriction.kind, 'suspended'), isNull(restriction.until));
const deletionCode = (email: string) => `delete-account-otp-${email}`;

@Injectable()
export class DrizzleAccountStore implements AccountStore {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async idByEmail(email: string): Promise<string | null> {
    const [row] = await this.db.select({ id: user.id }).from(user).where(eq(user.email, email));
    return row?.id ?? null;
  }

  async saveCode(email: string, code: string, expiresAt: Date): Promise<void> {
    const identifier = deletionCode(email);
    await this.db.transaction(async (tx) => {
      await tx.delete(verification).where(eq(verification.identifier, identifier));
      await tx
        .insert(verification)
        .values({ id: randomUUID(), identifier, value: `${this.hash(email, code)}:0`, expiresAt });
    });
  }

  async useCode(email: string, code: string, now: Date): Promise<boolean> {
    const mine = eq(verification.identifier, deletionCode(email));
    return this.db.transaction(async (tx) => {
      // Locked: attempts made at once are counted one by one.
      const [row] = await tx.select().from(verification).where(mine).for('update');
      if (!row || row.expiresAt <= now) return false;
      const [hash = '', failed = '0'] = row.value.split(':');
      const right = timingSafeEqual(Buffer.from(hash), Buffer.from(this.hash(email, code)));
      const failures = Number(failed) + 1;
      if (right || failures >= ATTEMPTS) await tx.delete(verification).where(mine);
      else
        await tx
          .update(verification)
          .set({ value: `${hash}:${failures}` })
          .where(mine);
      return right;
    });
  }

  private hash(email: string, code: string): string {
    return fingerprint(this.config.IDENTITY_HASH_KEY, `delete:${email}:${code}`);
  }

  async remove(userId: string): Promise<{ objectKeys: string[]; revocation: string | null }> {
    return this.db.transaction(async (tx) => {
      // Locked, so that a photo being changed at this moment is the one before or the one after, never missed.
      const [owner] = await tx
        .select({ email: user.email })
        .from(user)
        .where(eq(user.id, userId))
        .for('update');
      const photos = await tx
        .select({ key: photo.objectKey })
        .from(photo)
        .where(eq(photo.userId, userId))
        .union(
          tx
            .select({ key: photoCandidate.objectKey })
            .from(photoCandidate)
            .where(eq(photoCandidate.person, userId)),
        );
      const [permission] = await tx
        .select({ queued: appleToken.refreshToken })
        .from(appleToken)
        .where(eq(appleToken.userId, userId));
      // The codes sent to an address carry it, and are not tied to the account.
      if (owner) {
        await tx
          .delete(verification)
          .where(
            or(
              eq(verification.identifier, deletionCode(owner.email)),
              eq(verification.identifier, `sign-in-otp-${owner.email}`),
            ),
          );
      }
      const [banned] = await tx
        .select({ person: restriction.person })
        .from(restriction)
        .where(and(eq(restriction.person, userId), suspendedForGood));
      if (banned) {
        const until = new Date();
        until.setUTCFullYear(until.getUTCFullYear() + 1);
        await blockWaysIn(tx, this.config.IDENTITY_HASH_KEY, userId, 'suspended', until);
      }
      await tx.delete(user).where(eq(user.id, userId));
      return { objectKeys: photos.map(({ key }) => key), revocation: permission?.queued ?? null };
    });
  }

  async saveAppleToken(userId: string, token: string): Promise<void> {
    // Not the session secret: changing that one must not leave these unreadable.
    const refreshToken = encrypt(this.config.IDENTITY_HASH_KEY, 'apple-token', token);
    await this.db
      .insert(appleToken)
      .values({ userId, refreshToken })
      .onConflictDoUpdate({ target: appleToken.userId, set: { refreshToken } });
  }

  async queuedRevocations(): Promise<string[]> {
    const rows = await this.db.select().from(pendingAppleRevocation);
    return rows.map((row) => row.refreshToken);
  }

  readRevocation(queued: string): string {
    return decrypt(this.config.IDENTITY_HASH_KEY, 'apple-token', queued);
  }

  async unqueueRevocation(queued: string): Promise<void> {
    await this.db
      .delete(pendingAppleRevocation)
      .where(eq(pendingAppleRevocation.refreshToken, queued));
  }

  async removeUnfinished(startedBefore: Date): Promise<void> {
    await this.db
      .delete(user)
      .where(and(isNull(user.completedAt), lt(user.createdAt, startedBefore)));
  }

  async toWarn(seenBefore: Date): Promise<{ userId: string; email: string }[]> {
    return this.db
      .select({ userId: user.id, email: user.email })
      .from(user)
      .where(
        and(
          lt(user.lastSeenAt, seenBefore),
          // A warning from before they last came in no longer counts.
          or(isNull(user.inactivityWarnedAt), lt(user.inactivityWarnedAt, user.lastSeenAt)),
        ),
      );
  }

  async markWarned(userId: string, at: Date): Promise<void> {
    await this.db.update(user).set({ inactivityWarnedAt: at }).where(eq(user.id, userId));
  }

  async removeInactive(seenBefore: Date, warnedBefore: Date): Promise<void> {
    const inactive = and(
      lt(user.lastSeenAt, seenBefore),
      lt(user.inactivityWarnedAt, warnedBefore),
      lt(user.lastSeenAt, user.inactivityWarnedAt),
    );
    // One by one: their ways in stay shut for another year (spec 007, FR-010).
    const banned = await this.db
      .select({ id: user.id })
      .from(user)
      .innerJoin(restriction, eq(restriction.person, user.id))
      .where(and(inactive, suspendedForGood));
    for (const { id } of banned) await this.remove(id);
    // Decided and removed in one statement: whoever comes in meanwhile stays.
    await this.db.delete(user).where(inactive);
  }

  async forgetBlocks(expiredBefore: Date): Promise<void> {
    await this.db.delete(blockedIdentity).where(lt(blockedIdentity.expiresAt, expiredBefore));
  }

  async forgetCodes(expiredBefore: Date): Promise<void> {
    await this.db.delete(verification).where(lt(verification.expiresAt, expiredBefore));
  }

  async forgetCounters(startedBefore: Date): Promise<void> {
    await this.db.delete(rateLimit).where(lt(rateLimit.lastRequest, startedBefore.getTime()));
  }

  async queuedObjects(notedBefore: Date): Promise<string[]> {
    const rows = await this.db
      .select({ key: pendingObjectDeletion.objectKey })
      .from(pendingObjectDeletion)
      .where(lt(pendingObjectDeletion.createdAt, notedBefore));
    return rows.map((row) => row.key);
  }

  async unqueueObject(key: string): Promise<void> {
    await this.db.delete(pendingObjectDeletion).where(eq(pendingObjectDeletion.objectKey, key));
  }

  async alone(work: () => Promise<void>): Promise<void> {
    // The lock goes with the transaction, so a copy of the API that dies does not keep it.
    await this.db.transaction(async (tx) => {
      const { rows } = await tx.execute<{ mine: boolean }>(
        sql`select pg_try_advisory_xact_lock(hashtext('account-cleanup')) as mine`,
      );
      if (rows[0]?.mine) await work();
    });
  }
}
