import { Inject, Injectable } from '@nestjs/common';
import type Valkey from 'iovalkey';
import { CONFIG, type Config } from '../../../config/env';
import { VALKEY } from '../../../valkey/valkey.module';
import { fingerprint } from '../../identity/fingerprint';
import type { EntryCodes } from '../application/ports';

@Injectable()
export class ValkeyEntryCodes implements EntryCodes {
  constructor(
    @Inject(VALKEY) private readonly valkey: Valkey,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async keep(code: string, person: string, milliseconds: number): Promise<void> {
    await this.valkey.set(this.key(code), person, 'PX', milliseconds);
  }

  take(code: string): Promise<string | null> {
    return this.valkey.getdel(this.key(code));
  }

  private key = (code: string) =>
    `entry:${fingerprint(this.config.IDENTITY_HASH_KEY, `entry-code:${code}`)}`;
}
