import { Module } from '@nestjs/common';
import { CLOCK, type Clock } from '../../clock';
import { Cards } from '../encounters/application/cards';
import { EncountersModule } from '../encounters/encounters.module';
import { PhonesModule } from '../notices/phones.module';
import { Tickets } from '../safety/application/tickets';
import { SafetyModule } from '../safety/safety.module';
import { ChatController } from './adapters/chat.controller';
import { ChatCleanupTimer } from './adapters/cleanup-timer';
import { DrizzleChatStore } from './adapters/drizzle-chat-store';
import { LiveGateway } from './adapters/live.gateway';
import { EndChat } from './application/end-chat';
import { CHAT_STORE, type ChatStore, NOTICES, type Notices } from './application/ports';
import { ReadChat } from './application/read-chat';
import { SeeChat } from './application/see-chat';
import { SeeChats } from './application/see-chats';
import { SeeEndedChats } from './application/see-ended-chats';
import { SendMessage } from './application/send-message';

@Module({
  imports: [EncountersModule, SafetyModule, PhonesModule],
  controllers: [ChatController],
  providers: [
    { provide: CHAT_STORE, useClass: DrizzleChatStore },
    LiveGateway,
    { provide: NOTICES, useExisting: LiveGateway },
    {
      provide: SeeChats,
      useFactory: (chats: ChatStore, cards: Cards) => new SeeChats(chats, cards),
      inject: [CHAT_STORE, Cards],
    },
    {
      provide: SeeChat,
      useFactory: (chats: ChatStore, cards: Cards) => new SeeChat(chats, cards),
      inject: [CHAT_STORE, Cards],
    },
    {
      provide: SendMessage,
      useFactory: (chats: ChatStore, cards: Cards, notices: Notices, clock: Clock) =>
        new SendMessage(chats, cards, notices, clock),
      inject: [CHAT_STORE, Cards, NOTICES, CLOCK],
    },
    {
      provide: ReadChat,
      useFactory: (chats: ChatStore, cards: Cards) => new ReadChat(chats, cards),
      inject: [CHAT_STORE, Cards],
    },
    {
      provide: EndChat,
      useFactory: (chats: ChatStore, clock: Clock) => new EndChat(chats, clock),
      inject: [CHAT_STORE, CLOCK],
    },
    {
      provide: SeeEndedChats,
      useFactory: (chats: ChatStore, tickets: Tickets, clock: Clock) =>
        new SeeEndedChats(chats, tickets, clock),
      inject: [CHAT_STORE, Tickets, CLOCK],
    },
    ChatCleanupTimer,
  ],
  exports: [NOTICES, CHAT_STORE],
})
export class ChatModule {}
