import type { Hides } from '../../encounters/application/hides';
import type { PhotoStore } from '../../profile/application/photo-ports';
import type { ApplePermission } from './apple-permission';
import type { AccountMailer, AccountStore } from './ports';

const CODE_MINUTES = 10;

/** Removes an account, asked for from the app or, with a code sent to its address, from the web page (FR-007). */
export class DeleteAccount {
  constructor(
    private readonly accounts: AccountStore,
    private readonly photos: PhotoStore,
    private readonly mailer: AccountMailer,
    private readonly apple: ApplePermission,
    private readonly visible: Hides,
    private readonly clock: () => Date,
    private readonly newCode: () => string,
  ) {}

  async execute(userId: string): Promise<void> {
    const { objectKey, revocation } = await this.accounts.remove(userId);
    // The account is gone. If the photo store or Apple do not answer, what is left is queued for the daily cleanup;
    // where the person was is forgotten in minutes in any case.
    await Promise.allSettled([
      this.visible.hide(userId),
      this.removePhoto(objectKey),
      revocation ? this.apple.giveBack(revocation) : null,
    ]);
  }

  private async removePhoto(objectKey: string | null): Promise<void> {
    if (!objectKey) return;
    await this.photos.delete(objectKey);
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
