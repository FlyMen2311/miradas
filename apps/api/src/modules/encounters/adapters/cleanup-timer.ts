import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { CLOCK, type Clock } from '../../../clock';
import { SAFETY_STORE, type SafetyStore } from '../../safety/application/ports';
import {
  COINCIDENCE_STORE,
  type CoincidenceStore,
  LOOK_STORE,
  type LookStore,
  MARK_STORE,
  type MarkStore,
} from '../application/ports';

const HOURLY = 60 * 60_000;

/** What has ended no longer counts anywhere; every hour it is also erased. Several copies doing it do no harm. */
@Injectable()
export class CleanupTimer implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Encounters cleanup');
  private timer?: NodeJS.Timeout;

  constructor(
    @Inject(COINCIDENCE_STORE) private readonly coincidences: CoincidenceStore,
    @Inject(LOOK_STORE) private readonly looks: LookStore,
    @Inject(MARK_STORE) private readonly marks: MarkStore,
    @Inject(SAFETY_STORE) private readonly safety: SafetyStore,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => void this.run(), HOURLY);
    this.timer.unref();
  }

  onApplicationShutdown() {
    clearInterval(this.timer);
  }

  async run(): Promise<void> {
    const now = this.clock();
    const steps = [this.coincidences, this.looks, this.marks, this.safety].map((store) =>
      store.forgetExpired(now),
    );
    const failed = (await Promise.allSettled(steps)).some(({ status }) => status === 'rejected');
    // Not why: an error's own text can carry someone's data.
    if (failed)
      this.log.error('Not everything that ended was erased; it is tried again in an hour');
  }
}
