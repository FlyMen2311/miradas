import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { CLOCK, type Clock } from '../../../clock';
import { MAILER, type Mailer } from '../../identity/mailer';
import { REVIEW_NOTICES, type ReviewNotices } from '../application/ports';

const EVERY = 60_000;

/** One mail for all that is new, and one for all that is late (FR-004). */
@Injectable()
export class NoticeTimer implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Moderation');
  private timer?: NodeJS.Timeout;

  constructor(
    @Inject(REVIEW_NOTICES) private readonly notices: ReviewNotices,
    @Inject(MAILER) private readonly mailer: Mailer,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => {
      this.run().catch(() => {
        // Not why: an error's own text can carry someone's data.
        this.log.error('Whoever moderates could not be told; it is tried again in a minute');
      });
    }, EVERY);
    this.timer.unref();
  }

  onApplicationShutdown() {
    clearInterval(this.timer);
  }

  run(): Promise<void> {
    return this.notices.pending(this.clock(), async (to, late) => {
      await Promise.all(to.map((address) => this.mailer.sendToReview(address, late)));
    });
  }
}
