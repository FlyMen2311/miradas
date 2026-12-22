import { Global, Inject, Logger, Module, type OnApplicationShutdown } from '@nestjs/common';
import Valkey from 'iovalkey';
import { CONFIG, type Config } from '../config/env';

export const VALKEY = Symbol('Valkey');
const log = new Logger('Valkey');

/**
 * Connects with the first command, so the API starts and serves the rest without it. A command that cannot be sent fails
 * at once instead of waiting for the connection to come back.
 */
export function openValkey(url: string): Valkey {
  const valkey = new Valkey(url, {
    lazyConnect: true,
    connectTimeout: 2_000,
    commandTimeout: 2_000,
    maxRetriesPerRequest: 0,
    retryStrategy: (attempt) => Math.min(attempt * 200, 2_000),
  });
  let told = false;
  valkey.on('ready', () => {
    told = false;
  });
  valkey.on('error', (error: NodeJS.ErrnoException) => {
    // Once per outage, and only the kind of error: a message could carry the command and its positions.
    if (!told) log.error(`Not reachable (${error.code ?? error.name})`);
    told = true;
  });
  return valkey;
}

@Global()
@Module({
  providers: [
    {
      provide: VALKEY,
      inject: [CONFIG],
      useFactory: (config: Config) => openValkey(config.VALKEY_URL),
    },
  ],
  exports: [VALKEY],
})
export class ValkeyModule implements OnApplicationShutdown {
  constructor(@Inject(VALKEY) private readonly valkey: Valkey) {}

  onApplicationShutdown() {
    this.valkey.disconnect();
  }
}
