import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { CLOCK, type Clock } from '../../clock';
import { BeVisible } from '../encounters/application/be-visible';
import { EncountersModule } from '../encounters/encounters.module';
import { DrizzleProfileStore } from './adapters/drizzle-profile-store';
import { MeController } from './adapters/me.controller';
import { PhotoController } from './adapters/photo.controller';
import { S3PhotoStore } from './adapters/s3-photo-store';
import { SharpPhotoCleaner } from './adapters/sharp-photo-cleaner';
import {
  PHOTO_CLEANER,
  PHOTO_STORE,
  type PhotoCleaner,
  type PhotoStore,
} from './application/photo-ports';
import { PROFILE_STORE, type ProfileStore } from './application/profile-store';
import { SetBirthDate } from './application/set-birth-date';
import { SetPhoto } from './application/set-photo';
import { UpdateMe } from './application/update-me';

@Module({
  imports: [EncountersModule],
  controllers: [MeController, PhotoController],
  providers: [
    { provide: PROFILE_STORE, useClass: DrizzleProfileStore },
    {
      provide: SetBirthDate,
      useFactory: (store: ProfileStore, clock: Clock) => new SetBirthDate(store, clock),
      inject: [PROFILE_STORE, CLOCK],
    },
    {
      provide: UpdateMe,
      useFactory: (store: ProfileStore, visible: BeVisible, clock: Clock) =>
        new UpdateMe(store, visible, clock),
      inject: [PROFILE_STORE, BeVisible, CLOCK],
    },
    { provide: PHOTO_STORE, useClass: S3PhotoStore },
    { provide: PHOTO_CLEANER, useClass: SharpPhotoCleaner },
    {
      provide: SetPhoto,
      useFactory: (
        profiles: ProfileStore,
        photos: PhotoStore,
        cleaner: PhotoCleaner,
        clock: Clock,
      ) => new SetPhoto(profiles, photos, cleaner, clock, randomUUID),
      inject: [PROFILE_STORE, PHOTO_STORE, PHOTO_CLEANER, CLOCK],
    },
  ],
  // The account's removal takes its photo too.
  exports: [PHOTO_STORE],
})
export class ProfileModule {}
