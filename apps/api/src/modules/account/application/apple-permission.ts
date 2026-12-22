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

  /** Gives back that of an account already gone. If it fails, it stays queued. */
  async giveBack(queued: string): Promise<void> {
    if (!this.apple) throw new Error('No keys for Apple');
    await this.apple.revoke(this.accounts.readRevocation(queued));
    await this.accounts.unqueueRevocation(queued);
  }

  /** Gives back all that are queued. Fails at the end if any could not be: one does not leave out the rest. */
  async giveBackAll(): Promise<void> {
    let failures = 0;
    for (const queued of await this.accounts.queuedRevocations()) {
      await this.giveBack(queued).catch(() => {
        failures += 1;
      });
    }
    if (failures > 0) throw new Error(`${failures} permissions not given back`);
  }
}
