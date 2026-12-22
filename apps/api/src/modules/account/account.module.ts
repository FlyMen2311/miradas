import { randomInt } from 'node:crypto';
import { Module } from '@nestjs/common';
import { CLOCK, type Clock } from '../../clock';
import { MAILER } from '../identity/mailer';
import { PHOTO_STORE, type PhotoStore } from '../profile/application/photo-ports';
import { ProfileModule } from '../profile/profile.module';
import { AccountController } from './adapters/account.controller';
import { CleanupTimer } from './adapters/cleanup-timer';
import { DeletePage } from './adapters/delete-page';
import { DrizzleAccountStore } from './adapters/drizzle-account-store';
import { Cleanup } from './application/cleanup';
import { DeleteAccount } from './application/delete-account';
import { ACCOUNT_STORE, type AccountMailer, type AccountStore } from './application/ports';

const sixDigits = () => String(randomInt(1_000_000)).padStart(6, '0');

/** The end of accounts: asked for by the person, or because they were kept long enough. */
@Module({
  imports: [ProfileModule],
  controllers: [AccountController, DeletePage],
  providers: [
    { provide: ACCOUNT_STORE, useClass: DrizzleAccountStore },
    {
      provide: DeleteAccount,
      useFactory: (
        accounts: AccountStore,
        photos: PhotoStore,
        mailer: AccountMailer,
        clock: Clock,
      ) => new DeleteAccount(accounts, photos, mailer, clock, sixDigits),
      inject: [ACCOUNT_STORE, PHOTO_STORE, MAILER, CLOCK],
    },
    {
      provide: Cleanup,
      useFactory: (accounts: AccountStore, photos: PhotoStore, mailer: AccountMailer) =>
        new Cleanup(accounts, photos, mailer),
      inject: [ACCOUNT_STORE, PHOTO_STORE, MAILER],
    },
    CleanupTimer,
  ],
})
export class AccountModule {}
