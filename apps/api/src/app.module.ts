import { type DynamicModule, Module } from '@nestjs/common';
import { CONFIG, type Config } from './config/env';
import { DatabaseModule } from './db/database.module';
import { AccountModule } from './modules/account/account.module';
import { ChatModule } from './modules/chat/chat.module';
import { EncountersModule } from './modules/encounters/encounters.module';
import { HealthModule } from './modules/health/health.module';
import { IdentityModule } from './modules/identity/identity.module';
import { ModerationModule } from './modules/moderation/moderation.module';
import { NoticesModule } from './modules/notices/notices.module';
import { ProfileModule } from './modules/profile/profile.module';
import { ValkeyModule } from './valkey/valkey.module';

@Module({})
class ConfigModule {}

@Module({})
export class AppModule {}

/** The application with its validated configuration, available to every module. */
export function appModule(config: Config): DynamicModule {
  return {
    module: AppModule,
    imports: [
      {
        module: ConfigModule,
        global: true,
        providers: [{ provide: CONFIG, useValue: config }],
        exports: [CONFIG],
      },
      DatabaseModule,
      ValkeyModule,
      IdentityModule,
      HealthModule,
      ProfileModule,
      EncountersModule,
      ChatModule,
      ModerationModule,
      NoticesModule,
      AccountModule,
    ],
  };
}
