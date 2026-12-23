import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { MoveLooks } from '../application/move-looks';

const EVERY = 60_000;

/** Every minute. Several copies of the API doing it do no harm. */
@Injectable()
export class LooksTimer implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Looks');
  private timer?: NodeJS.Timeout;

  constructor(private readonly move: MoveLooks) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => {
      // Not why: an error's own text can carry someone's data.
      this.move.execute().catch(() => {
        this.log.error('The looks that wait were not looked over; it is tried again in a minute');
      });
    }, EVERY);
    this.timer.unref();
  }

  onApplicationShutdown() {
    clearInterval(this.timer);
  }
}
