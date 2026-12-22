import { and, eq, gt } from 'drizzle-orm';
import type { Database } from '../../db/database';
import { account, blockedIdentity, user } from '../../db/schema';
import { fingerprint } from './fingerprint';

const emailBlock = (key: string, email: string) => fingerprint(key, `email:${email}`);

const accountBlock = (key: string, provider: string, id: string) =>
  fingerprint(key, `account:${provider}:${id}`);

export const isBlockedEmail = (db: Database, key: string, email: string, now: Date) =>
  isBlocked(db, emailBlock(key, email), now);

/** `id` is the person's identifier at Google or Apple: it stays the same when their address changes. */
export const isBlockedAccount = (
  db: Database,
  key: string,
  provider: string,
  id: string,
  now: Date,
) => isBlocked(db, accountBlock(key, provider, id), now);

async function isBlocked(db: Database, hash: string, now: Date): Promise<boolean> {
  const rows = await db
    .select({ hash: blockedIdentity.hash })
    .from(blockedIdentity)
    .where(and(eq(blockedIdentity.hash, hash), gt(blockedIdentity.expiresAt, now)));
  return rows.length > 0;
}

/**
 * Removes the account and keeps, until `until`, a fingerprint of its address and of each of its ways in, in one
 * transaction: there is never one without the other.
 */
export async function removeAndBlock(
  db: Database,
  key: string,
  userId: string,
  until: Date,
): Promise<void> {
  await db.transaction(async (tx) => {
    const [owner] = await tx.select({ email: user.email }).from(user).where(eq(user.id, userId));
    if (!owner) return;
    const ways = await tx
      .select({ provider: account.providerId, id: account.accountId })
      .from(account)
      .where(eq(account.userId, userId));
    const hashes = [
      emailBlock(key, owner.email),
      ...ways.map((way) => accountBlock(key, way.provider, way.id)),
    ];
    for (const hash of new Set(hashes)) {
      await tx
        .insert(blockedIdentity)
        .values({ hash, expiresAt: until })
        .onConflictDoUpdate({ target: blockedIdentity.hash, set: { expiresAt: until } });
    }
    await tx.delete(user).where(eq(user.id, userId));
  });
}
