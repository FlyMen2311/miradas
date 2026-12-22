import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { CONFIG, type Config } from '../../../config/env';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { pendingObjectDeletion, photo, preference, profile, user } from '../../../db/schema';
import { removeAndBlock } from '../../identity/blocks';
import type { ProfileStore } from '../application/profile-store';
import { isComplete } from '../domain/completion';
import type { Gender, Me } from '../domain/me';
import type { ProfilePatch } from '../domain/preference';

@Injectable()
export class DrizzleProfileStore implements ProfileStore {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async read(userId: string): Promise<Me> {
    const [own] = await this.db.select().from(profile).where(eq(profile.userId, userId));
    const [wanted] = await this.db.select().from(preference).where(eq(preference.userId, userId));
    const answers = {
      ...(own?.name ? { name: own.name } : {}),
      ...(own?.birthDate ? { birthDate: own.birthDate } : {}),
      ...(own?.gender ? { gender: own.gender } : {}),
      ...(wanted?.seeks ? { seeks: wanted.seeks } : {}),
      ...(wanted?.ageMin != null && wanted.ageMax != null
        ? { ageMin: wanted.ageMin, ageMax: wanted.ageMax }
        : {}),
      secondChance: own?.secondChance ?? false,
      hasPhoto: (await this.photoKey(userId)) !== null,
    };
    return { complete: isComplete(answers), ...answers };
  }

  async saveProfile(userId: string, patch: ProfilePatch): Promise<void> {
    await this.db.update(profile).set(patch).where(eq(profile.userId, userId));
  }

  async saveSeeks(
    userId: string,
    answer: { seeks: Gender[]; consentAt: Date; version: string } | null,
  ): Promise<void> {
    const values = {
      seeks: answer?.seeks ?? null,
      consentAt: answer?.consentAt ?? null,
      consentVersion: answer?.version ?? null,
    };
    await this.db
      .insert(preference)
      .values({ userId, ...values })
      .onConflictDoUpdate({ target: preference.userId, set: values });
  }

  async saveAgeRange(userId: string, range: { min: number; max: number }): Promise<void> {
    const values = { ageMin: range.min, ageMax: range.max };
    await this.db
      .insert(preference)
      .values({ userId, ...values })
      .onConflictDoUpdate({ target: preference.userId, set: values });
  }

  async markCompleted(userId: string, at: Date): Promise<void> {
    await this.db
      .update(user)
      .set({ completedAt: at })
      .where(and(eq(user.id, userId), isNull(user.completedAt)));
  }

  async photoKey(userId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ key: photo.objectKey })
      .from(photo)
      .where(eq(photo.userId, userId));
    return row?.key ?? null;
  }

  async queueObject(key: string): Promise<void> {
    await this.db.insert(pendingObjectDeletion).values({ objectKey: key }).onConflictDoNothing();
  }

  async savePhoto(
    userId: string,
    saved: { key: string; width: number; height: number; bytes: number },
  ): Promise<void> {
    const values = {
      objectKey: saved.key,
      width: saved.width,
      height: saved.height,
      bytes: saved.bytes,
      createdAt: new Date(),
    };
    await this.db.transaction(async (tx) => {
      await tx
        .insert(photo)
        .values({ userId, ...values })
        .onConflictDoUpdate({ target: photo.userId, set: values });
      await tx.delete(pendingObjectDeletion).where(eq(pendingObjectDeletion.objectKey, saved.key));
    });
  }

  async unqueueObject(key: string): Promise<void> {
    await this.db.delete(pendingObjectDeletion).where(eq(pendingObjectDeletion.objectKey, key));
  }

  async saveBirthDate(userId: string, birthDate: string): Promise<boolean> {
    const saved = await this.db
      .insert(profile)
      .values({ userId, birthDate })
      .onConflictDoUpdate({
        target: profile.userId,
        set: { birthDate },
        setWhere: isNull(profile.birthDate),
      })
      .returning({ userId: profile.userId });
    return saved.length > 0;
  }

  async refuseUnderage(userId: string, until: Date): Promise<void> {
    await removeAndBlock(this.db, this.config.IDENTITY_HASH_KEY, userId, until);
  }
}
