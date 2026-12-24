import { Inject, Logger, Module, type OnApplicationShutdown } from '@nestjs/common';
import { CLOCK, type Clock } from '../../clock';
import { CONFIG, type Config } from '../../config/env';
import { createApns } from './adapters/apns';
import { DrizzleNoticeStore } from './adapters/drizzle-notice-store';
import { DrizzlePhones } from './adapters/drizzle-phones';
import { createFcm } from './adapters/fcm';
import { NoticesController } from './adapters/notices.controller';
import {
  NOTICE_STORE,
  type NoticeStore,
  PHONES,
  type Phones,
  SENDERS,
  type Senders,
} from './application/ports';
import { SeenNotices } from './application/seen-notices';

const APNS = Symbol('Apns');

/** Whose phones are told and of what (spec 008). Apart from what is announced, so that any module can say it was seen. */
@Module({
  controllers: [NoticesController],
  providers: [
    { provide: PHONES, useClass: DrizzlePhones },
    { provide: NOTICE_STORE, useClass: DrizzleNoticeStore },
    { provide: APNS, useFactory: createApns, inject: [CONFIG] },
    {
      provide: SENDERS,
      useFactory: (config: Config, ios: ReturnType<typeof createApns>): Senders => {
        const android = createFcm(config);
        return { ...(android ? { android } : {}), ...(ios ? { ios } : {}) };
      },
      inject: [CONFIG, APNS],
    },
    {
      provide: SeenNotices,
      useFactory: (notices: NoticeStore, phones: Phones, senders: Senders, clock: Clock) => {
        const log = new Logger('Notices');
        // Not why: an error's own text can carry someone's data.
        const failed = () => log.error('A notice already seen could not be taken away');
        return new SeenNotices(notices, phones, senders, clock, failed);
      },
      inject: [NOTICE_STORE, PHONES, SENDERS, CLOCK],
    },
  ],
  exports: [PHONES, NOTICE_STORE, SENDERS, SeenNotices],
})
export class PhonesModule implements OnApplicationShutdown {
  constructor(@Inject(APNS) private readonly apns: ReturnType<typeof createApns>) {}

  onApplicationShutdown() {
    this.apns?.close();
  }
}
