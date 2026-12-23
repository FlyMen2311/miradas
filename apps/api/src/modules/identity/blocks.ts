import { and, eq, gt, isNull } from 'drizzle-orm';
import type { Database } from '../../db/database';
import { account, blockedIdentity, measure, user } from '../../db/schema';
import { fingerprint } from './fingerprint';

const emailBlock = (key: string, email: string) => fingerprint(key, `email:${email}`);

const accountBlock = (key: string, provider: string, id: string) =>
  fingerprint(key, `account:${provider}:${id}`);

export type WhyBlocked = 'underage' | 'suspended';

export async function whyBlockedEmail(
  db: Database,
  key: string,
  email: string,
  now: Date,
): Promise<WhyBlocked | null> {
  const why = await whyBlocked(db, emailBlock(key, email), now);
  if (why) return why;
  // Suspended for good when the account was already gone: only its fingerprint was left (spec 007, FR-010).
  const [banned] = await db
    .select({ id: measure.id })
    .from(measure)
    .where(
      and(
        eq(measure.personHash, fingerprint(key, email)),
        eq(measure.kind, 'forever'),
        isNull(measure.person),
        isNull(measure.annulledAt),
        gt(measure.expiresAt, now),
      ),
    );
  return banned ? 'suspended' : null;
}

/** `id` is the person's identifier at Google or Apple: it stays the same when their address changes. */
export const whyBlockedAccount = (
  db: Database,
  key: string,
  provider: string,
  id: string,
  now: Date,
) => whyBlocked(db, accountBlock(key, provider, id), now);

async function whyBlocked(db: Database, hash: string, now: Date): Promise<WhyBlocked | null> {
  const [row] = await db
    .select({ why: blockedIdentity.why })
    .from(blockedIdentity)
    .where(and(eq(blockedIdentity.hash, hash), gt(blockedIdentity.expiresAt, now)));
  return row?.why ?? null;
}

/** Keeps, until `until`, a fingerprint of the address of an account and of each of its ways in, before it goes. */
export async function blockWaysIn(
  tx: Pick<Database, 'select' | 'insert'>,
  key: string,
  userId: string,
  why: WhyBlocked,
  until: Date,
): Promise<void> {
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
      .values({ hash, why, expiresAt: until })
      .onConflictDoUpdate({ target: blockedIdentity.hash, set: { why, expiresAt: until } });
  }
}

/** Whoever is under 18. In one transaction: there is never a removed account without its block. */
export async function removeAndBlock(
  db: Database,
  key: string,
  userId: string,
  until: Date,
): Promise<void> {
  await db.transaction(async (tx) => {
    await blockWaysIn(tx, key, userId, 'underage', until);
    await tx.delete(user).where(eq(user.id, userId));
  });
}
