import { Module } from '@nestjs/common';
import { S3PhotoStore } from './adapters/s3-photo-store';
import { SharpPhotoCleaner } from './adapters/sharp-photo-cleaner';
import { PHOTO_CLEANER, PHOTO_STORE } from './application/photo-ports';

/** Where the photos are, apart from the profile so that both it and «Cerca» can use it. */
@Module({
  providers: [
    { provide: PHOTO_STORE, useClass: S3PhotoStore },
    { provide: PHOTO_CLEANER, useClass: SharpPhotoCleaner },
  ],
  exports: [PHOTO_STORE, PHOTO_CLEANER],
})
export class PhotoStoreModule {}
