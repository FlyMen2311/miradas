import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { CLOCK, type Clock } from '../../clock';
import { PhonesModule } from '../notices/phones.module';
import { PHOTO_STORE, type PhotoStore } from '../profile/application/photo-ports';
import { PhotoStoreModule } from '../profile/photo-store.module';
import { Recover } from '../safety/application/recover';
import { Tickets } from '../safety/application/tickets';
import { SafetyModule } from '../safety/safety.module';
import { CleanupTimer } from './adapters/cleanup-timer';
import { DrizzleCoincidenceStore } from './adapters/drizzle-coincidence-store';
import { DrizzleLookStore } from './adapters/drizzle-look-store';
import { DrizzleMarkStore } from './adapters/drizzle-mark-store';
import { DrizzlePeople } from './adapters/drizzle-people';
import { ForgetTimer } from './adapters/forget-timer';
import { LooksController } from './adapters/looks.controller';
import { LooksTimer } from './adapters/looks-timer';
import { MarksController } from './adapters/marks.controller';
import { NearbyController } from './adapters/nearby.controller';
import { ValkeyVisibilityStore } from './adapters/valkey-visibility-store';
import { VisibilityController } from './adapters/visibility.controller';
import { AnswerLook } from './application/answer-look';
import { BeVisible } from './application/be-visible';
import { Cards } from './application/cards';
import { Marks } from './application/marks';
import { MoveLooks } from './application/move-looks';
import { MoveReunions } from './application/move-reunions';
import {
  COINCIDENCE_STORE,
  type CoincidenceStore,
  LOOK_STORE,
  type LookStore,
  MARK_STORE,
  type MarkStore,
  PEOPLE,
  type People,
  VISIBILITY_STORE,
  type VisibilityStore,
} from './application/ports';
import { ReceivePosition } from './application/receive-position';
import { SeeLooks } from './application/see-looks';
import { SeeNearby } from './application/see-nearby';
import { SendLook } from './application/send-look';

/** Being visible, meeting others (spec 003) looking at them (spec 004) and marking them in secret (spec 006). */
@Module({
  imports: [SafetyModule, PhotoStoreModule, PhonesModule],
  controllers: [VisibilityController, NearbyController, LooksController, MarksController],
  providers: [
    { provide: VISIBILITY_STORE, useClass: ValkeyVisibilityStore },
    { provide: PEOPLE, useClass: DrizzlePeople },
    { provide: COINCIDENCE_STORE, useClass: DrizzleCoincidenceStore },
    { provide: LOOK_STORE, useClass: DrizzleLookStore },
    { provide: MARK_STORE, useClass: DrizzleMarkStore },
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
      provide: Cards,
      useFactory: (people: People, photos: PhotoStore, tickets: Tickets, clock: Clock) =>
        new Cards(people, photos, tickets, clock),
      inject: [PEOPLE, PHOTO_STORE, Tickets, CLOCK],
    },
    {
      provide: SeeNearby,
      useFactory: (
        coincidences: CoincidenceStore,
        looks: LookStore,
        cards: Cards,
        store: VisibilityStore,
        clock: Clock,
      ) => new SeeNearby(coincidences, looks, cards, store, clock),
      inject: [COINCIDENCE_STORE, LOOK_STORE, Cards, VISIBILITY_STORE, CLOCK],
    },
    {
      provide: SendLook,
      useFactory: (coincidences: CoincidenceStore, looks: LookStore, cards: Cards, clock: Clock) =>
        new SendLook(coincidences, looks, cards, clock),
      inject: [COINCIDENCE_STORE, LOOK_STORE, Cards, CLOCK],
    },
    {
      provide: AnswerLook,
      useFactory: (looks: LookStore, cards: Cards, clock: Clock) =>
        new AnswerLook(looks, cards, clock),
      inject: [LOOK_STORE, Cards, CLOCK],
    },
    {
      provide: SeeLooks,
      useFactory: (looks: LookStore, cards: Cards, clock: Clock) =>
        new SeeLooks(looks, cards, clock),
      inject: [LOOK_STORE, Cards, CLOCK],
    },
    {
      provide: MoveLooks,
      useFactory: (looks: LookStore, store: VisibilityStore, cards: Cards, clock: Clock) =>
        new MoveLooks(looks, store, cards, clock),
      inject: [LOOK_STORE, VISIBILITY_STORE, Cards, CLOCK],
    },
    {
      provide: Marks,
      useFactory: (coincidences: CoincidenceStore, marks: MarkStore, cards: Cards, clock: Clock) =>
        new Marks(coincidences, marks, cards, clock),
      inject: [COINCIDENCE_STORE, MARK_STORE, Cards, CLOCK],
    },
    {
      provide: MoveReunions,
      useFactory: (marks: MarkStore, store: VisibilityStore, cards: Cards, clock: Clock) =>
        new MoveReunions(marks, store, cards, clock),
      inject: [MARK_STORE, VISIBILITY_STORE, Cards, CLOCK],
    },
    ForgetTimer,
    LooksTimer,
    CleanupTimer,
  ],
  // An account that is deleted or withdraws its consent is hidden too. The chat shows people with the same cards, and the notices ask before telling.
  exports: [BeVisible, Cards, COINCIDENCE_STORE, LOOK_STORE, VISIBILITY_STORE],
})
export class EncountersModule {}
