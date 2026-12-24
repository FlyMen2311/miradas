import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, ne } from 'drizzle-orm';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { phone, session } from '../../../db/schema';
import type { Phones } from '../application/ports';
import type { Phone } from '../domain/notice';

@Injectable()
export class DrizzlePhones implements Phones {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async register(sessionId: string, { platform, token }: Phone): Promise<void> {
    const updatedAt = new Date();
    await this.db.transaction(async (tx) => {
      await tx.delete(phone).where(and(eq(phone.token, token), ne(phone.sessionId, sessionId)));
      await tx
        .insert(phone)
        .values({ sessionId, platform, token, updatedAt })
        .onConflictDoUpdate({ target: phone.sessionId, set: { platform, token, updatedAt } });
    });
  }

  async forget(sessionId: string): Promise<void> {
    await this.db.delete(phone).where(eq(phone.sessionId, sessionId));
  }

  async forgetToken(token: string): Promise<void> {
    await this.db.delete(phone).where(eq(phone.token, token));
  }

  of(person: string, now: Date): Promise<Phone[]> {
    return this.db
      .select({ platform: phone.platform, token: phone.token })
      .from(phone)
      .innerJoin(session, eq(session.id, phone.sessionId))
      .where(and(eq(session.userId, person), gt(session.expiresAt, now)));
  }
}
