import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { Enforce } from '../application/enforce';

/** A suspension has to be felt in less than 10 seconds (SC-003). */
const EVERY = 5_000;

@Injectable()
export class EnforceTimer implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Moderation');
  private timer?: NodeJS.Timeout;

  constructor(private readonly enforce: Enforce) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => {
      this.enforce.execute().catch(() => {
        // Not why: an error's own text can carry someone's data.
        this.log.error('New restrictions were not carried out; it is tried again in 5 seconds');
      });
    }, EVERY);
    this.timer.unref();
  }

  onApplicationShutdown() {
    clearInterval(this.timer);
  }
}
