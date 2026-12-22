import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { CLOCK, type Clock } from '../../../clock';
import { Cleanup } from '../application/cleanup';

const AFTER_START = 60_000;
const DAILY = 24 * 60 * 60 * 1000;

/** Runs the cleanup a minute after the API starts and every 24 hours from then on. */
@Injectable()
export class CleanupTimer implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Cleanup');
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly cleanup: Cleanup,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  onApplicationBootstrap() {
    this.schedule(AFTER_START);
  }

  onApplicationShutdown() {
    clearTimeout(this.timer);
  }

  private schedule(wait: number) {
    this.timer = setTimeout(() => {
      this.schedule(DAILY);
      void this.run();
    }, wait);
    this.timer.unref();
  }

  private async run() {
    // Only which steps failed: an error's own text can carry someone's data (FR-012).
    try {
      const failed = await this.cleanup.run(this.clock());
      if (failed.length > 0) this.log.error(`Steps to try again tomorrow: ${failed.join(', ')}`);
    } catch {
      this.log.error('It could not run: the database does not answer');
    }
  }
}
