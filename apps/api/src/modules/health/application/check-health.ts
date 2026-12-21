import { type Health, healthOf, type ProbeStatus } from '../domain/health-status';

/** Port: answers when the database can serve a query, throws otherwise. */
export interface DatabaseProbe {
  ping(): Promise<void>;
}

export const DATABASE_PROBE = Symbol('DatabaseProbe');

/** A database slower than this counts as down (research D5). */
export const PROBE_TIMEOUT_MS = 2_000;

export class CheckHealth {
  constructor(
    private readonly database: DatabaseProbe,
    private readonly timeoutMs: number = PROBE_TIMEOUT_MS,
  ) {}

  async execute(): Promise<Health> {
    return healthOf({ database: await this.probe() });
  }

  private async probe(): Promise<ProbeStatus> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<'down'>((resolve) => {
      timer = setTimeout(() => resolve('down'), this.timeoutMs);
    });
    const answer = this.database.ping().then(
      () => 'ok' as const,
      () => 'down' as const,
    );
    try {
      return await Promise.race([answer, timeout]);
    } finally {
      clearTimeout(timer);
    }
  }
}
