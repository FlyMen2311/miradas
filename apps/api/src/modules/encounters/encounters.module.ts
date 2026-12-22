import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { CLOCK, type Clock } from '../../clock';
import { DrizzleCoincidenceStore } from './adapters/drizzle-coincidence-store';
import { DrizzlePeople } from './adapters/drizzle-people';
import { ForgetTimer } from './adapters/forget-timer';
import { ValkeyVisibilityStore } from './adapters/valkey-visibility-store';
import { VisibilityController } from './adapters/visibility.controller';
import { BeVisible } from './application/be-visible';
import {
  COINCIDENCE_STORE,
  type CoincidenceStore,
  PEOPLE,
  type People,
  VISIBILITY_STORE,
  type VisibilityStore,
} from './application/ports';
import { ReceivePosition } from './application/receive-position';

/** Being visible and meeting others (spec 003). */
@Module({
  controllers: [VisibilityController],
  providers: [
    { provide: VISIBILITY_STORE, useClass: ValkeyVisibilityStore },
    { provide: PEOPLE, useClass: DrizzlePeople },
    { provide: COINCIDENCE_STORE, useClass: DrizzleCoincidenceStore },
    {
      provide: BeVisible,
      useFactory: (store: VisibilityStore, people: People, clock: Clock) =>
        new BeVisible(store, people, clock, randomUUID),
      inject: [VISIBILITY_STORE, PEOPLE, CLOCK],
    },
    {
      provide: ReceivePosition,
      useFactory: (
        store: VisibilityStore,
        people: People,
        coincidences: CoincidenceStore,
        clock: Clock,
      ) => new ReceivePosition(store, people, coincidences, clock),
      inject: [VISIBILITY_STORE, PEOPLE, COINCIDENCE_STORE, CLOCK],
    },
    ForgetTimer,
  ],
  // An account that is deleted or withdraws its consent is hidden too.
  exports: [BeVisible],
})
export class EncountersModule {}
