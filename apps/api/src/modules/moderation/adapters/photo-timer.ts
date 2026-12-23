import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { CheckPhotos } from '../application/check-photos';

/** A right photo is published in less than a minute (SC-005). */
const EVERY = 2_000;
/** After a failure: without the models, there is no use in trying all the time. */
const AFTER_FAILURE = 30_000;

/** Several copies of the API checking the same photo do no harm: the first result counts. */
@Injectable()
export class PhotoTimer implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Moderation');
  private timer?: NodeJS.Timeout;
  private stopped = false;

  constructor(private readonly photos: CheckPhotos) {}

  onApplicationBootstrap() {
    this.next(EVERY);
  }

  onApplicationShutdown() {
    this.stopped = true;
    clearTimeout(this.timer);
  }

  /** After the previous round, never two at once. */
  private next(wait: number) {
    if (this.stopped) return;
    this.timer = setTimeout(async () => {
      const failures = await this.photos.execute().catch(() => 1);
      if (failures > 0 && !this.stopped) {
        // Not whose nor why: an error's own text can carry someone's data.
        this.log.error('Some photos could not be checked; they wait and are tried again');
      }
      this.next(failures > 0 ? AFTER_FAILURE : EVERY);
    }, wait);
    this.timer.unref();
  }
}
