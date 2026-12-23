import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, isNull } from 'drizzle-orm';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { keptEvidence, photo, profile, report, user } from '../../../db/schema';
import { CASES, type Cases, type EvidenceStore } from '../application/ports';

@Injectable()
export class DrizzleEvidence implements EvidenceStore {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(CASES) private readonly cases: Cases,
  ) {}

  async collect(moderator: string, id: string) {
    // By the same way as the page: with its limits, and noted down.
    const file = await this.cases.read(moderator, id);
    if (!file) return null;
    const [who] = await this.db
      .select({
        name: profile.name,
        birthDate: profile.birthDate,
        email: user.email,
        since: user.createdAt,
        photoKey: photo.objectKey,
      })
      .from(report)
      .innerJoin(user, eq(user.id, report.reported))
      .leftJoin(profile, eq(profile.userId, user.id))
      .leftJoin(photo, eq(photo.userId, user.id))
      .where(eq(report.id, id));
    const { photoKey = null, ...person } = who ?? {};
    return {
      reports: file.reports.map((one) => one.id),
      content: {
        person: who ? person : null,
        reports: file.reports.map(({ reason, text, messages, createdAt }) => ({
          reason,
          text,
          messages,
          createdAt,
        })),
      },
      photoKey,
    };
  }

  pending() {
    return this.db
      .select({ id: keptEvidence.id, createdAt: keptEvidence.createdAt })
      .from(keptEvidence)
      .where(isNull(keptEvidence.toldAt))
      .orderBy(asc(keptEvidence.createdAt));
  }

  async told(id: string, reference: string, now: Date): Promise<boolean> {
    const told = await this.db
      .update(keptEvidence)
      .set({ toldAt: now, reference })
      .where(and(eq(keptEvidence.id, id), isNull(keptEvidence.toldAt)))
      .returning({ id: keptEvidence.id });
    return told.length > 0;
  }
}
