import { Module } from '@nestjs/common';
import { CLOCK, type Clock } from '../../clock';
import { CONFIG, type Config } from '../../config/env';
import { DrizzleSafetyStore } from './adapters/drizzle-safety-store';
import { SafetyController } from './adapters/safety.controller';
import { AesTicketCipher } from './adapters/ticket-cipher';
import { KeepAway } from './application/keep-away';
import {
  SAFETY_STORE,
  type SafetyStore,
  TICKET_CIPHER,
  type TicketCipher,
} from './application/ports';
import { Recover } from './application/recover';
import { Tickets } from './application/tickets';

/** Blocking and reporting other people (spec 003, story 4). */
@Module({
  controllers: [SafetyController],
  providers: [
    { provide: SAFETY_STORE, useClass: DrizzleSafetyStore },
    {
      provide: TICKET_CIPHER,
      useFactory: (config: Config) => new AesTicketCipher(config.IDENTITY_HASH_KEY),
      inject: [CONFIG],
    },
    {
      provide: Tickets,
      useFactory: (store: SafetyStore, cipher: TicketCipher) => new Tickets(store, cipher),
      inject: [SAFETY_STORE, TICKET_CIPHER],
    },
    {
      provide: KeepAway,
      useFactory: (store: SafetyStore, tickets: Tickets, clock: Clock) =>
        new KeepAway(store, tickets, clock),
      inject: [SAFETY_STORE, Tickets, CLOCK],
    },
    {
      provide: Recover,
      useFactory: (store: SafetyStore, clock: Clock) => new Recover(store, clock),
      inject: [SAFETY_STORE, CLOCK],
    },
  ],
  exports: [Tickets, Recover, SAFETY_STORE],
})
export class SafetyModule {}
