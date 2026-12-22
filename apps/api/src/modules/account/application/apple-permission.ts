import type { AccountStore, Apple } from './ports';

/** Keeps what is needed to give back the permission to use an Apple account, and gives it back (research D6). */
export class ApplePermission {
  constructor(
    private readonly accounts: AccountStore,
    private readonly apple: Apple | null,
  ) {}

  async keep(userId: string, code: string): Promise<boolean> {
    const token = await this.apple?.exchange(code);
    if (!token) return false;
    await this.accounts.saveAppleToken(userId, token);
    return true;
  }

  /** Gives back those of accounts already gone. Fails at the end if any could not be: it stays queued. */
  async giveBack(): Promise<void> {
    let failures = 0;
    for (const { id, refreshToken } of await this.accounts.queuedRevocations()) {
      try {
        if (!this.apple) throw new Error('No keys for Apple');
        await this.apple.revoke(refreshToken);
        await this.accounts.unqueueRevocation(id);
      } catch {
        failures += 1;
      }
    }
    if (failures > 0) throw new Error(`${failures} permissions not given back`);
  }
}
