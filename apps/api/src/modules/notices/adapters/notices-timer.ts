import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { HoldCoincidences } from '../application/hold-coincidences';
import { SendDue } from '../application/send-due';

/** SC-001 gives ten seconds for a notice to arrive: this leaves most of them to Google and Apple. */
const SEND_EVERY = 2_000;
const HOLD_EVERY = 60_000;

/** Several copies of the API doing it do no harm: each notice is taken by one. */
@Injectable()
export class NoticesTimer implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Notices');
  private readonly timers: NodeJS.Timeout[] = [];

  constructor(
    private readonly due: SendDue,
    private readonly hold: HoldCoincidences,
  ) {}

  onApplicationBootstrap() {
    this.repeat(this.due, SEND_EVERY);
    this.repeat(this.hold, HOLD_EVERY);
  }

  onApplicationShutdown() {
    for (const timer of this.timers) clearInterval(timer);
  }

  private repeat(task: { execute(): Promise<void> }, every: number) {
    let running = false;
    const timer = setInterval(async () => {
      // One that takes long is not started again on top.
      if (running) return;
      running = true;
      try {
        await task.execute();
      } catch {
        // Not why: an error's own text can carry someone's data.
        this.log.error('The notices were not looked over; it is tried again shortly');
      } finally {
        running = false;
      }
    }, every);
    timer.unref();
    this.timers.push(timer);
  }
}
