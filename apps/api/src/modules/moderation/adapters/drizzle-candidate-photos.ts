import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, sql } from 'drizzle-orm';
import { CONFIG, type Config } from '../../../config/env';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import {
  keptEvidence,
  measure,
  moderationLog,
  pendingObjectDeletion,
  photo,
  photoCandidate,
  profile,
  user,
} from '../../../db/schema';
import { fingerprint } from '../../identity/fingerprint';
import type { AskResult, CandidatePhotos, WaitingPhoto } from '../application/ports';
import { NO_REASON } from '../domain/measures';
import type { PhotoVerdict } from '../domain/photo-verdict';
import { inTurn, type Queries, restrict } from './effects';

/** In each round: the rest waits for the next one, with whatever came meanwhile. */
const ROUND = 50;

@Injectable()
export class DrizzleCandidatePhotos implements CandidatePhotos {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  unchecked() {
    return this.db
      .select({ id: photoCandidate.id, key: photoCandidate.objectKey })
      .from(photoCandidate)
      .where(eq(photoCandidate.state, 'checking'))
      .orderBy(asc(photoCandidate.createdAt))
      .limit(ROUND);
  }

  settle(id: string, verdict: PhotoVerdict, now: Date): Promise<string | null> {
    return this.db.transaction(async (tx) => {
      if (verdict.result === 'published')
        return (await publish(tx, id, 'checking'))?.replaced ?? null;
      await tx
        .update(photoCandidate)
        .set({
          state: verdict.result,
          reason: verdict.reason,
          reviewAt: verdict.result === 'review' ? now : null,
        })
        .where(and(eq(photoCandidate.id, id), eq(photoCandidate.state, 'checking')));
      return null;
    });
  }

  async ask(userId: string, now: Date): Promise<AskResult> {
    const asked = await this.db
      .update(photoCandidate)
      .set({ state: 'review', reviewAt: now, notified: 'no' })
      .where(
        and(
          eq(photoCandidate.person, userId),
          eq(photoCandidate.state, 'rejected'),
          eq(photoCandidate.final, false),
        ),
      )
      .returning({ id: photoCandidate.id });
    if (asked.length > 0) return 'done';
    const [own] = await this.db
      .select({ final: photoCandidate.final })
      .from(photoCandidate)
      .where(eq(photoCandidate.person, userId));
    return own?.final ? 'ALREADY_REVIEWED' : 'NOT_REJECTED';
  }

  async waiting(moderator: string): Promise<WaitingPhoto[]> {
    return (await this.inReview(moderator)).flatMap(complete);
  }

  async read(moderator: string, id: string): Promise<WaitingPhoto | null> {
    const [found] = (await this.inReview(moderator, id)).flatMap(complete);
    if (!found) return null;
    await this.db.insert(moderationLog).values({ moderator, did: 'opened', photo: id });
    return found;
  }

  async decide(moderator: string, id: string, verdict: PhotoVerdict): Promise<boolean> {
    if ((await this.inReview(moderator, id)).length === 0) return false;
    return this.db.transaction(async (tx) => {
      const done =
        verdict.result === 'published'
          ? await publish(tx, id, 'review')
          : await reject(tx, id, verdict.reason);
      if (!done) return false;
      await tx.insert(moderationLog).values({ moderator, did: 'decided', photo: id });
      return true;
    });
  }

  async keep(
    moderator: string,
    id: string,
    sealed: (person: Record<string, unknown>) => string,
    now: Date,
  ): Promise<boolean> {
    if ((await this.inReview(moderator, id)).length === 0) return false;
    return this.db.transaction(async (tx) => {
      const [gone] = await tx
        .delete(photoCandidate)
        .where(and(eq(photoCandidate.id, id), eq(photoCandidate.state, 'review')))
        .returning({ person: photoCandidate.person });
      if (!gone) return false;
      const { person } = gone;
      await inTurn(tx, person);
      const [who] = await tx
        .select({
          name: profile.name,
          birthDate: profile.birthDate,
          email: user.email,
          since: user.createdAt,
        })
        .from(user)
        .leftJoin(profile, eq(profile.userId, user.id))
        .where(eq(user.id, person));
      if (!who) return false;
      await tx.delete(photo).where(eq(photo.userId, person));
      const [decided] = await tx
        .insert(measure)
        .values({
          person,
          personHash: fingerprint(this.config.IDENTITY_HASH_KEY, who.email),
          kind: 'forever',
          rule: 'other',
          note: NO_REASON,
          createdAt: now,
        })
        .returning({ id: measure.id });
      await restrict(tx, person, { kind: 'suspended', until: null, why: 'other' });
      await tx.insert(keptEvidence).values({ moderator, content: sealed(who) });
      const about = { moderator, photo: id, measure: decided?.id };
      await tx.insert(moderationLog).values([
        { ...about, did: 'kept' },
        { ...about, did: 'decided' },
      ]);
      return true;
    });
  }

  private inReview(moderator: string, id?: string) {
    return this.db
      .select({
        id: photoCandidate.id,
        key: photoCandidate.objectKey,
        reason: photoCandidate.reason,
        reviewAt: photoCandidate.reviewAt,
      })
      .from(photoCandidate)
      .where(
        and(
          eq(photoCandidate.state, 'review'),
          id ? eq(photoCandidate.id, id) : undefined,
          sql`${photoCandidate.person} <> ${moderator} and not exists (
            select 1 from report r where r.reporter = ${moderator} and r.reported = ${photoCandidate.person}
          )`,
        ),
      )
      .orderBy(asc(photoCandidate.reviewAt), asc(photoCandidate.id));
  }
}

type Row = {
  id: string;
  key: string;
  reason: WaitingPhoto['reason'] | null;
  reviewAt: Date | null;
};

const complete = ({ reason, reviewAt, ...row }: Row): WaitingPhoto[] =>
  reason && reviewAt ? [{ ...row, reason, reviewAt }] : [];

async function reject(tx: Queries, id: string, reason: WaitingPhoto['reason']): Promise<boolean> {
  const rejected = await tx
    .update(photoCandidate)
    .set({ state: 'rejected', reason, reviewAt: null, final: true })
    .where(and(eq(photoCandidate.id, id), eq(photoCandidate.state, 'review')))
    .returning({ id: photoCandidate.id });
  return rejected.length > 0;
}

/** Null if it is not in that state any more: decided, or another photo took its place. */
async function publish(tx: Queries, id: string, state: 'checking' | 'review') {
  const [row] = await tx
    .delete(photoCandidate)
    .where(and(eq(photoCandidate.id, id), eq(photoCandidate.state, state)))
    .returning();
  if (!row) return null;
  const { person: userId, objectKey, width, height, bytes } = row;
  const [before] = await tx
    .select({ key: photo.objectKey })
    .from(photo)
    .where(eq(photo.userId, userId))
    .for('update');
  const values = { objectKey, width, height, bytes, createdAt: row.createdAt };
  await tx
    .insert(photo)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: photo.userId, set: values });
  // Queued by the trigger when it stopped being a candidate.
  await tx.delete(pendingObjectDeletion).where(eq(pendingObjectDeletion.objectKey, objectKey));
  return { replaced: before?.key ?? null };
}
