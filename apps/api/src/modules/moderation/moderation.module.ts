import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { CLOCK, type Clock } from '../../clock';
import { CONFIG, type Config } from '../../config/env';
import { NOTICES, type Notices } from '../chat/application/ports';
import { ChatModule } from '../chat/chat.module';
import { BeVisible } from '../encounters/application/be-visible';
import { EncountersModule } from '../encounters/encounters.module';
import { PhonesModule } from '../notices/phones.module';
import {
  PHOTO_CLEANER,
  PHOTO_STORE,
  type PhotoCleaner,
  type PhotoStore,
} from '../profile/application/photo-ports';
import { PhotoStoreModule } from '../profile/photo-store.module';
import { aesSeal } from './adapters/aes-seal';
import { AgeCheckController } from './adapters/age-check.controller';
import { CleanUpTimer } from './adapters/clean-up-timer';
import { DrizzleAgeChecks } from './adapters/drizzle-age-checks';
import { DrizzleAppeals } from './adapters/drizzle-appeals';
import { DrizzleCandidatePhotos } from './adapters/drizzle-candidate-photos';
import { DrizzleCases } from './adapters/drizzle-cases';
import { DrizzleEvidence } from './adapters/drizzle-evidence';
import { DrizzleLeftovers } from './adapters/drizzle-leftovers';
import { DrizzleModerators } from './adapters/drizzle-moderators';
import { DrizzleRestricted } from './adapters/drizzle-restricted';
import { DrizzleReviewNotices } from './adapters/drizzle-review-notices';
import { DrizzleStandingStore } from './adapters/drizzle-standing-store';
import { EnforceTimer } from './adapters/enforce-timer';
import { EnterPage } from './adapters/enter-page';
import { ModerationPage } from './adapters/moderation-page';
import { NoticeTimer } from './adapters/notice-timer';
import { OnnxPhotoChecker } from './adapters/onnx-photo-checker';
import { PhotoTimer } from './adapters/photo-timer';
import { RulesPages } from './adapters/rules-pages';
import { StandingController } from './adapters/standing.controller';
import { checkTotp } from './adapters/totp';
import { ValkeyEntryCodes } from './adapters/valkey-entry-codes';
import { AgeChecking } from './application/age-check';
import { Appealing } from './application/appeals';
import { CheckPhotos } from './application/check-photos';
import { CleanUp } from './application/clean-up';
import { Enforce } from './application/enforce';
import { Enter } from './application/enter';
import { KeepEvidence } from './application/keep-evidence';
import {
  AGE_CHECKS,
  type AgeChecks,
  APPEALS,
  type Appeals,
  CANDIDATE_PHOTOS,
  CASES,
  type CandidatePhotos,
  type Cases,
  ENTRY_CODES,
  type EntryCodes,
  EVIDENCE,
  type EvidenceStore,
  LEFTOVERS,
  type Leftovers,
  MODERATORS,
  type Moderators,
  PHOTO_CHECKER,
  type PhotoChecker,
  RESTRICTED,
  REVIEW_NOTICES,
  type Restricted,
  STANDING_STORE,
  type StandingStore,
} from './application/ports';
import { Review } from './application/review';
import { ReviewPhotos } from './application/review-photos';
import { SeeStanding } from './application/standing';

const random = {
  code: () => String(randomInt(100_000_000)).padStart(8, '0'),
  session: () => randomBytes(32).toString('base64url'),
};

/** Reading the reports and keeping out whoever does harm (spec 007). */
@Module({
  imports: [ChatModule, EncountersModule, PhonesModule, PhotoStoreModule],
  controllers: [StandingController, AgeCheckController, EnterPage, ModerationPage, RulesPages],
  providers: [
    { provide: RESTRICTED, useClass: DrizzleRestricted },
    {
      provide: Enforce,
      inject: [RESTRICTED, BeVisible, NOTICES],
      useFactory: (restricted: Restricted, visible: BeVisible, live: Notices) =>
        new Enforce(restricted, visible, live),
    },
    EnforceTimer,
    { provide: STANDING_STORE, useClass: DrizzleStandingStore },
    {
      provide: SeeStanding,
      inject: [STANDING_STORE, CLOCK],
      useFactory: (store: StandingStore, clock: Clock) => new SeeStanding(store, clock),
    },
    { provide: MODERATORS, useClass: DrizzleModerators },
    { provide: ENTRY_CODES, useClass: ValkeyEntryCodes },
    {
      provide: Enter,
      inject: [MODERATORS, ENTRY_CODES, CLOCK],
      useFactory: (moderators: Moderators, codes: EntryCodes, clock: Clock) =>
        new Enter(moderators, codes, checkTotp, random, clock),
    },
    { provide: CASES, useClass: DrizzleCases },
    {
      provide: Review,
      inject: [CASES, PHOTO_STORE, CLOCK],
      useFactory: (cases: Cases, photos: PhotoStore, clock: Clock) =>
        new Review(cases, photos, clock),
    },
    { provide: APPEALS, useClass: DrizzleAppeals },
    {
      provide: Appealing,
      inject: [APPEALS, CLOCK],
      useFactory: (appeals: Appeals, clock: Clock) => new Appealing(appeals, clock),
    },
    { provide: AGE_CHECKS, useClass: DrizzleAgeChecks },
    {
      provide: AgeChecking,
      inject: [AGE_CHECKS, PHOTO_STORE, PHOTO_CLEANER, CONFIG, CLOCK],
      useFactory: (
        checks: AgeChecks,
        photos: PhotoStore,
        cleaner: PhotoCleaner,
        config: Config,
        clock: Clock,
      ) => {
        const seal = aesSeal(config.IDENTITY_HASH_KEY, 'age-image');
        return new AgeChecking(checks, photos, cleaner, seal, clock, randomUUID);
      },
    },
    { provide: EVIDENCE, useClass: DrizzleEvidence },
    {
      provide: KeepEvidence,
      inject: [EVIDENCE, CASES, PHOTO_STORE, CONFIG, CLOCK],
      useFactory: (
        evidence: EvidenceStore,
        cases: Cases,
        photos: PhotoStore,
        config: Config,
        clock: Clock,
      ) => {
        const seal = aesSeal(config.IDENTITY_HASH_KEY, 'evidence');
        return new KeepEvidence(evidence, cases, photos, seal, clock);
      },
    },
    { provide: PHOTO_CHECKER, useClass: OnnxPhotoChecker },
    { provide: CANDIDATE_PHOTOS, useClass: DrizzleCandidatePhotos },
    {
      provide: CheckPhotos,
      inject: [CANDIDATE_PHOTOS, PHOTO_CHECKER, PHOTO_STORE, CLOCK],
      useFactory: (
        candidates: CandidatePhotos,
        checker: PhotoChecker,
        photos: PhotoStore,
        clock: Clock,
      ) => new CheckPhotos(candidates, checker, photos, clock),
    },
    PhotoTimer,
    {
      provide: ReviewPhotos,
      inject: [CANDIDATE_PHOTOS, PHOTO_STORE, CONFIG, CLOCK],
      useFactory: (
        candidates: CandidatePhotos,
        photos: PhotoStore,
        config: Config,
        clock: Clock,
      ) => {
        const seal = aesSeal(config.IDENTITY_HASH_KEY, 'evidence');
        return new ReviewPhotos(candidates, photos, seal, clock);
      },
    },
    { provide: LEFTOVERS, useClass: DrizzleLeftovers },
    {
      provide: CleanUp,
      inject: [LEFTOVERS, CLOCK],
      useFactory: (leftovers: Leftovers, clock: Clock) => new CleanUp(leftovers, clock),
    },
    CleanUpTimer,
    { provide: REVIEW_NOTICES, useClass: DrizzleReviewNotices },
    NoticeTimer,
  ],
})
export class ModerationModule {}
