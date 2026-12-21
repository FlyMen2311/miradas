import { type DynamicModule, Global, Module } from '@nestjs/common';
import { CONFIG, type Config } from './config/env';
import { HealthModule } from './modules/health/health.module';

@Global()
@Module({})
class ConfigModule {
  static with(config: Config): DynamicModule {
    return {
      module: ConfigModule,
      providers: [{ provide: CONFIG, useValue: config }],
      exports: [CONFIG],
    };
  }
}

@Module({})
export class AppModule {
  static with(config: Config): DynamicModule {
    return { module: AppModule, imports: [ConfigModule.with(config), HealthModule] };
  }
}
