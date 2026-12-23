import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { CLOCK, type Clock } from '../../../clock';
import { CHAT_STORE, type ChatStore } from '../application/ports';

const EVERY = 60_000;

/** Every minute, what has ended: hidden copies, messages of old reports and pairs that may meet again. */
@Injectable()
export class ChatCleanupTimer implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Chat');
  private timer?: NodeJS.Timeout;

  constructor(
    @Inject(CHAT_STORE) private readonly chats: ChatStore,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => void this.run(), EVERY);
    this.timer.unref();
  }

  onApplicationShutdown() {
    clearInterval(this.timer);
  }

  async run(): Promise<void> {
    try {
      await this.chats.forgetExpired(this.clock());
    } catch {
      // Not why: an error's own text can carry someone's data.
      this.log.error('What ended was not erased; it is tried again in a minute');
    }
  }
}
