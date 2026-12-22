import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { Pool } from 'pg';
import { CONFIG, type Config } from '../config/env';
import { type Database, openDatabase } from './database';

export const DATABASE = Symbol('Database');
const POOL = Symbol('Pool');

@Global()
@Module({
  providers: [
    {
      provide: POOL,
      inject: [CONFIG],
      // Connects on the first query: documenting the API or starting without a database makes no connection.
      useFactory: (config: Config) => new Pool({ connectionString: config.DATABASE_URL }),
    },
    { provide: DATABASE, inject: [POOL], useFactory: (pool: Pool): Database => openDatabase(pool) },
  ],
  exports: [DATABASE],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(POOL) private readonly pool: Pool) {}

  async onApplicationShutdown() {
    await this.pool.end();
  }
}
