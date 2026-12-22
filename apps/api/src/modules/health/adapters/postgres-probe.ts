import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';
import { CONFIG, type Config } from '../../../config/env';
import { type DatabaseProbe, PROBE_TIMEOUT_MS } from '../application/check-health';

/** Asks PostgreSQL for `SELECT 1`, giving up after 2 s, connecting included. */
@Injectable()
export class PostgresProbe implements DatabaseProbe, OnModuleDestroy {
  private readonly pool: Pool;

  constructor(@Inject(CONFIG) config: Config) {
    this.pool = new Pool({
      connectionString: config.DATABASE_URL,
      max: 2,
      connectionTimeoutMillis: PROBE_TIMEOUT_MS,
      query_timeout: PROBE_TIMEOUT_MS,
      statement_timeout: PROBE_TIMEOUT_MS,
    });
    // An idle client that loses its connection must not bring the process down: the next probe reports it.
    this.pool.on('error', () => {});
  }

  async ping(): Promise<void> {
    await this.pool.query('SELECT 1');
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
