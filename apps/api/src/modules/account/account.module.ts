import { randomInt } from 'node:crypto';
import { Module } from '@nestjs/common';
import { CLOCK, type Clock } from '../../clock';
import { CONFIG } from '../../config/env';
import { BeVisible } from '../encounters/application/be-visible';
import { EncountersModule } from '../encounters/encounters.module';
import { MAILER } from '../identity/mailer';
import { PHOTO_STORE, type PhotoStore } from '../profile/application/photo-ports';
import { ProfileModule } from '../profile/profile.module';
import { AccountController } from './adapters/account.controller';
import { createApple } from './adapters/apple-client';
import { CleanupTimer } from './adapters/cleanup-timer';
import { DeletePage } from './adapters/delete-page';
import { DrizzleAccountStore } from './adapters/drizzle-account-store';
import { ApplePermission } from './application/apple-permission';
import { Cleanup } from './application/cleanup';
import { DeleteAccount } from './application/delete-account';
import {
  ACCOUNT_STORE,
  type AccountMailer,
  type AccountStore,
  APPLE,
  type Apple,
} from './application/ports';

const sixDigits = () => String(randomInt(1_000_000)).padStart(6, '0');

/** The end of accounts: asked for by the person, or because they were kept long enough. */
@Module({
  imports: [ProfileModule, EncountersModule],
  controllers: [AccountController, DeletePage],
  providers: [
    { provide: ACCOUNT_STORE, useClass: DrizzleAccountStore },
    { provide: APPLE, inject: [CONFIG], useFactory: createApple },
    {
      provide: ApplePermission,
      useFactory: (accounts: AccountStore, apple: Apple | null) =>
        new ApplePermission(accounts, apple),
      inject: [ACCOUNT_STORE, APPLE],
    },
    {
      provide: DeleteAccount,
      useFactory: (
        accounts: AccountStore,
        photos: PhotoStore,
        mailer: AccountMailer,
        apple: ApplePermission,
        visible: BeVisible,
        clock: Clock,
      ) => new DeleteAccount(accounts, photos, mailer, apple, visible, clock, sixDigits),
      inject: [ACCOUNT_STORE, PHOTO_STORE, MAILER, ApplePermission, BeVisible, CLOCK],
    },
    {
      provide: Cleanup,
      useFactory: (
        accounts: AccountStore,
        photos: PhotoStore,
        mailer: AccountMailer,
        apple: ApplePermission,
      ) => new Cleanup(accounts, photos, mailer, apple),
      inject: [ACCOUNT_STORE, PHOTO_STORE, MAILER, ApplePermission],
    },
    CleanupTimer,
  ],
})
export class AccountModule {}
