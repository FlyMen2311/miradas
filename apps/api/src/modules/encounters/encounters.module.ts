import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { CLOCK, type Clock } from '../../clock';
import { PHOTO_STORE, type PhotoStore } from '../profile/application/photo-ports';
import { PhotoStoreModule } from '../profile/photo-store.module';
import { Recover } from '../safety/application/recover';
import { Tickets } from '../safety/application/tickets';
import { SafetyModule } from '../safety/safety.module';
import { CleanupTimer } from './adapters/cleanup-timer';
import { DrizzleCoincidenceStore } from './adapters/drizzle-coincidence-store';
import { DrizzlePeople } from './adapters/drizzle-people';
import { ForgetTimer } from './adapters/forget-timer';
import { NearbyController } from './adapters/nearby.controller';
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
import { SeeNearby } from './application/see-nearby';

/** Being visible and meeting others (spec 003). */
@Module({
  imports: [SafetyModule, PhotoStoreModule],
  controllers: [VisibilityController, NearbyController],
  providers: [
    { provide: VISIBILITY_STORE, useClass: ValkeyVisibilityStore },
    { provide: PEOPLE, useClass: DrizzlePeople },
    { provide: COINCIDENCE_STORE, useClass: DrizzleCoincidenceStore },
    {
      provide: BeVisible,
      useFactory: (store: VisibilityStore, people: People, recover: Recover, clock: Clock) =>
        new BeVisible(store, people, recover, clock, randomUUID),
      inject: [VISIBILITY_STORE, PEOPLE, Recover, CLOCK],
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
    {
      provide: SeeNearby,
      useFactory: (
        coincidences: CoincidenceStore,
        people: People,
        photos: PhotoStore,
        tickets: Tickets,
        store: VisibilityStore,
        clock: Clock,
      ) => new SeeNearby(coincidences, people, photos, tickets, store, clock),
      inject: [COINCIDENCE_STORE, PEOPLE, PHOTO_STORE, Tickets, VISIBILITY_STORE, CLOCK],
    },
    ForgetTimer,
    CleanupTimer,
  ],
  // An account that is deleted or withdraws its consent is hidden too.
  exports: [BeVisible],
})
export class EncountersModule {}
