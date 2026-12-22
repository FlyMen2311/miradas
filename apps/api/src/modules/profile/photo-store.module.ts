import { Module } from '@nestjs/common';
import { S3PhotoStore } from './adapters/s3-photo-store';
import { PHOTO_STORE } from './application/photo-ports';

/** Where the photos are, apart from the profile so that both it and «Cerca» can use it. */
@Module({ providers: [{ provide: PHOTO_STORE, useClass: S3PhotoStore }], exports: [PHOTO_STORE] })
export class PhotoStoreModule {}
