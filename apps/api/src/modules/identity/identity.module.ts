import { Global, Module } from '@nestjs/common';
import { CLOCK, type Clock, systemClock } from '../../clock';
import { CONFIG, type Config } from '../../config/env';
import type { Database } from '../../db/database';
import { DATABASE } from '../../db/database.module';
import { AUTH, createAuth } from './auth';
import { createMailer } from './mailer';

@Global()
@Module({
  providers: [
    { provide: CLOCK, useValue: systemClock },
    {
      provide: AUTH,
      inject: [CONFIG, DATABASE, CLOCK],
      useFactory: (config: Config, db: Database, clock: Clock) =>
        createAuth(config, db, createMailer(config), clock),
    },
  ],
  exports: [AUTH, CLOCK],
})
export class IdentityModule {}
