import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { CleanUp } from '../application/clean-up';

const EVERY = 3_600_000;

/** Several copies of the API doing it do no harm. */
@Injectable()
export class CleanUpTimer implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Moderation');
  private timer?: NodeJS.Timeout;

  constructor(private readonly cleanUp: CleanUp) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => {
      // Not why: an error's own text can carry someone's data.
      this.cleanUp.execute().catch(() => {
        this.log.error('What was over could not be removed; it is tried again in an hour');
      });
    }, EVERY);
    this.timer.unref();
  }

  onApplicationShutdown() {
    clearInterval(this.timer);
  }
}
