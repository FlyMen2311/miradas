import { describe, expect, it } from 'vitest';
import { CheckHealth, type DatabaseProbe, PROBE_TIMEOUT_MS } from './check-health';

const probe = (answer: () => Promise<void>): DatabaseProbe => ({ ping: answer });

describe('CheckHealth', () => {
  it('reports ok when the database answers', async () => {
    const health = await new CheckHealth(probe(async () => {})).execute();
    expect(health).toEqual({ status: 'ok', checks: { database: 'ok' } });
  });

  it('reports the database down when the probe fails', async () => {
    const health = await new CheckHealth(
      probe(async () => {
        throw new Error('connection refused');
      }),
    ).execute();
    expect(health).toEqual({ status: 'unavailable', checks: { database: 'down' } });
  });

  it('reports the database down when it takes more than 2 s', async () => {
    expect(PROBE_TIMEOUT_MS).toBe(2_000);
    const slow = probe(() => new Promise((resolve) => setTimeout(resolve, 60_000)));
    const started = Date.now();
    const health = await new CheckHealth(slow, 50).execute();
    expect(health.checks.database).toBe('down');
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});
