import type { PhotoStore } from '../../profile/application/photo-ports';
import type { AccountMailer, AccountStore } from './ports';

const CODE_MINUTES = 10;

/** Removes an account, asked for from the app or, with a code sent to its address, from the web page (FR-007). */
export class DeleteAccount {
  constructor(
    private readonly accounts: AccountStore,
    private readonly photos: PhotoStore,
    private readonly mailer: AccountMailer,
    private readonly clock: () => Date,
    private readonly newCode: () => string,
  ) {}

  async execute(userId: string): Promise<void> {
    const { objectKey } = await this.accounts.remove(userId);
    if (!objectKey) return;
    try {
      await this.photos.delete(objectKey);
    } catch {
      // The account is gone all the same; the photo stays queued and the daily cleanup removes it.
      return;
    }
    await this.accounts.unqueueObject(objectKey);
  }

  /** Sends a code if the address has an account. Whoever asks must not be told whether it does. */
  async sendCode(email: string): Promise<void> {
    if (!(await this.accounts.idByEmail(email))) return;
    const code = this.newCode();
    const expiresAt = new Date(this.clock().getTime() + CODE_MINUTES * 60_000);
    await this.accounts.saveCode(email, code, expiresAt);
    await this.mailer.sendDeletionCode(email, code);
  }

  async withCode(email: string, code: string): Promise<boolean> {
    if (!(await this.accounts.useCode(email, code, this.clock()))) return false;
    const userId = await this.accounts.idByEmail(email);
    if (userId) await this.execute(userId);
    return true;
  }
}
