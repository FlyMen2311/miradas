import { Module } from '@nestjs/common';
import { NOTICES, type Notices } from '../chat/application/ports';
import { ChatModule } from '../chat/chat.module';
import { BeVisible } from '../encounters/application/be-visible';
import { EncountersModule } from '../encounters/encounters.module';
import { DrizzleRestricted } from './adapters/drizzle-restricted';
import { EnforceTimer } from './adapters/enforce-timer';
import { Enforce } from './application/enforce';
import { RESTRICTED, type Restricted } from './application/ports';

/** Reading the reports and keeping out whoever does harm (spec 007). */
@Module({
  imports: [ChatModule, EncountersModule],
  providers: [
    { provide: RESTRICTED, useClass: DrizzleRestricted },
    {
      provide: Enforce,
      inject: [RESTRICTED, BeVisible, NOTICES],
      useFactory: (restricted: Restricted, visible: BeVisible, live: Notices) =>
        new Enforce(restricted, visible, live),
    },
    EnforceTimer,
  ],
})
export class ModerationModule {}
