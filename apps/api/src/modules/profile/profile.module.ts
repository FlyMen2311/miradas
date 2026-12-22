import { Module } from '@nestjs/common';
import { CLOCK, type Clock } from '../../clock';
import { DrizzleProfileStore } from './adapters/drizzle-profile-store';
import { MeController } from './adapters/me.controller';
import { PROFILE_STORE, type ProfileStore } from './application/profile-store';
import { SetBirthDate } from './application/set-birth-date';

@Module({
  controllers: [MeController],
  providers: [
    { provide: PROFILE_STORE, useClass: DrizzleProfileStore },
    {
      provide: SetBirthDate,
      useFactory: (store: ProfileStore, clock: Clock) => new SetBirthDate(store, clock),
      inject: [PROFILE_STORE, CLOCK],
    },
  ],
})
export class ProfileModule {}
