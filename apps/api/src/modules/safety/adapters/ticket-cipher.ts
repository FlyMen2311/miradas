import { decrypt, encrypt } from '../../../encryption';
import type { TicketCipher } from '../application/ports';
import type { Ticket } from '../domain/ticket';

export class AesTicketCipher implements TicketCipher {
  constructor(private readonly secret: string) {}

  seal(ticket: Ticket): string {
    return encrypt(this.secret, 'ticket', JSON.stringify(ticket));
  }

  open(sealed: string): Ticket | null {
    try {
      return JSON.parse(decrypt(this.secret, 'ticket', sealed)) as Ticket;
    } catch {
      return null;
    }
  }
}
