import { Module } from '@nestjs/common';
import { HealthController } from './adapters/health.controller';
import { PostgresProbe } from './adapters/postgres-probe';
import { CheckHealth, DATABASE_PROBE, type DatabaseProbe } from './application/check-health';

@Module({
  controllers: [HealthController],
  providers: [
    { provide: DATABASE_PROBE, useClass: PostgresProbe },
    {
      provide: CheckHealth,
      useFactory: (database: DatabaseProbe) => new CheckHealth(database),
      inject: [DATABASE_PROBE],
    },
  ],
})
export class HealthModule {}
