import { expect, it } from 'vitest';
import { newTicket } from '../domain/ticket';
import { AesTicketCipher } from './ticket-cipher';

const ticket = newTicket('a'.repeat(32), { id: 'b'.repeat(32), hash: 'c'.repeat(64) }, new Date());
const cipher = new AesTicketCipher('a-secret-of-the-server-0123456789');

it('is read back only as it was given, and with the same secret', () => {
  const sealed = cipher.seal(ticket);
  expect(sealed.length).toBeLessThanOrEqual(500);
  expect(sealed).not.toContain('bbbb');
  expect(cipher.open(sealed)).toEqual(ticket);
  expect(cipher.open(`${sealed.slice(0, -4)}AAAA`)).toBeNull();
  expect(cipher.open('nothing')).toBeNull();
  expect(new AesTicketCipher('another-secret-0123456789012345').open(sealed)).toBeNull();
});
