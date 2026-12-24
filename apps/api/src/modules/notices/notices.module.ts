import { Logger, Module } from '@nestjs/common';
import { CLOCK, type Clock } from '../../clock';
import { CHAT_STORE, type ChatStore } from '../chat/application/ports';
import { ChatModule } from '../chat/chat.module';
import { Cards } from '../encounters/application/cards';
import {
  COINCIDENCE_STORE,
  type CoincidenceStore,
  LOOK_STORE,
  type LookStore,
  VISIBILITY_STORE,
  type VisibilityStore,
} from '../encounters/application/ports';
import { EncountersModule } from '../encounters/encounters.module';
import { NoticesTimer } from './adapters/notices-timer';
import { createAnnounced } from './application/announced';
import { HoldCoincidences } from './application/hold-coincidences';
import {
  NOTICE_STORE,
  type NoticeStore,
  PHONES,
  type Phones,
  SENDERS,
  type Senders,
} from './application/ports';
import { SendDue } from './application/send-due';
import { PhonesModule } from './phones.module';

/** Tells what happens with the app closed (spec 008). */
@Module({
  imports: [PhonesModule, EncountersModule, ChatModule],
  providers: [
    {
      provide: SendDue,
      useFactory: (
        notices: NoticeStore,
        phones: Phones,
        senders: Senders,
        looks: LookStore,
        chats: ChatStore,
        met: CoincidenceStore,
        visible: VisibilityStore,
        cards: Cards,
        clock: Clock,
      ) => {
        const log = new Logger('Notices');
        const announced = createAnnounced({ looks, chats, met, visible, cards, notices });
        // Not why: an error's own text can carry someone's data.
        const failed = () => log.error('A notice could not be sent; it is tried again later');
        return new SendDue(notices, phones, senders, announced, clock, failed);
      },
      inject: [
        NOTICE_STORE,
        PHONES,
        SENDERS,
        LOOK_STORE,
        CHAT_STORE,
        COINCIDENCE_STORE,
        VISIBILITY_STORE,
        Cards,
        CLOCK,
      ],
    },
    {
      provide: HoldCoincidences,
      useFactory: (notices: NoticeStore, visible: VisibilityStore, clock: Clock) =>
        new HoldCoincidences(notices, visible, clock),
      inject: [NOTICE_STORE, VISIBILITY_STORE, CLOCK],
    },
    NoticesTimer,
  ],
})
export class NoticesModule {}
