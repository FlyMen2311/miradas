import { Global, Module } from '@nestjs/common';
import { CLOCK, type Clock, systemClock } from '../../clock';
import { CONFIG, type Config } from '../../config/env';
import type { Database } from '../../db/database';
import { DATABASE } from '../../db/database.module';
import { AUTH, createAuth } from './auth';
import { createMailer, MAILER, type Mailer } from './mailer';

@Global()
@Module({
  providers: [
    { provide: CLOCK, useValue: systemClock },
    { provide: MAILER, inject: [CONFIG], useFactory: createMailer },
    {
      provide: AUTH,
      inject: [CONFIG, DATABASE, MAILER, CLOCK],
      useFactory: (config: Config, db: Database, mailer: Mailer, clock: Clock) =>
        createAuth(config, db, mailer, clock),
    },
  ],
  exports: [AUTH, CLOCK, MAILER],
})
export class IdentityModule {}
