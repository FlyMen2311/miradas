import {
  Inject,
  Injectable,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { CLOCK, type Clock } from '../../../clock';
import { VISIBILITY_STORE, type VisibilityStore } from '../application/ports';

const EVERY = 60_000;
const SILENT = 2 * 60_000;

/** Every minute, forgets where those who stopped sending were. Several copies of the API doing it do no harm. */
@Injectable()
export class ForgetTimer implements OnApplicationBootstrap, OnApplicationShutdown {
  private timer?: NodeJS.Timeout;

  constructor(
    @Inject(VISIBILITY_STORE) private readonly store: VisibilityStore,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => {
      const before = new Date(this.clock().getTime() - SILENT);
      // If the store is down there is nothing to forget, and its own module has said so.
      this.store.forgetSilent(before).catch(() => undefined);
    }, EVERY);
    this.timer.unref();
  }

  onApplicationShutdown() {
    clearInterval(this.timer);
  }
}
