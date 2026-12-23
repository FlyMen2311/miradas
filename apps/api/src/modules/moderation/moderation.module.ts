import { randomBytes, randomInt } from 'node:crypto';
import { Module } from '@nestjs/common';
import { CLOCK, type Clock } from '../../clock';
import { NOTICES, type Notices } from '../chat/application/ports';
import { ChatModule } from '../chat/chat.module';
import { BeVisible } from '../encounters/application/be-visible';
import { EncountersModule } from '../encounters/encounters.module';
import { DrizzleModerators } from './adapters/drizzle-moderators';
import { DrizzleRestricted } from './adapters/drizzle-restricted';
import { DrizzleStandingStore } from './adapters/drizzle-standing-store';
import { EnforceTimer } from './adapters/enforce-timer';
import { EnterPage } from './adapters/enter-page';
import { ModerationPage } from './adapters/moderation-page';
import { StandingController } from './adapters/standing.controller';
import { checkTotp } from './adapters/totp';
import { ValkeyEntryCodes } from './adapters/valkey-entry-codes';
import { Enforce } from './application/enforce';
import { Enter } from './application/enter';
import {
  ENTRY_CODES,
  type EntryCodes,
  MODERATORS,
  type Moderators,
  RESTRICTED,
  type Restricted,
  STANDING_STORE,
  type StandingStore,
} from './application/ports';
import { SeeStanding } from './application/standing';

const random = {
  code: () => String(randomInt(100_000_000)).padStart(8, '0'),
  session: () => randomBytes(32).toString('base64url'),
};

/** Reading the reports and keeping out whoever does harm (spec 007). */
@Module({
  imports: [ChatModule, EncountersModule],
  controllers: [StandingController, EnterPage, ModerationPage],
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
  ],
})
export class ModerationModule {}
