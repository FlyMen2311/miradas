import { decrypt, encrypt } from '../../../encryption';
import type { Seal } from '../application/ports';

export const aesSeal = (secret: string, purpose: 'age-image' | 'evidence'): Seal => ({
  close: (text) => encrypt(secret, purpose, text),
  open: (sealed) => decrypt(secret, purpose, sealed),
});
