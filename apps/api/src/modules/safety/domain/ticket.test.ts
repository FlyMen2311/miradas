import { expect, it } from 'vitest';
import { newTicket, personIn } from './ticket';

const NOW = new Date('2026-12-22T12:00:00Z');
const later = (hours: number) => new Date(NOW.getTime() + hours * 60 * 60_000);
const person = { id: 'marcos', hash: 'hash' };

it('says whom it is about, for 25 hours and only to who received it', () => {
  const ticket = newTicket('julia', person, NOW);
  expect(personIn(ticket, 'julia', NOW)).toEqual(person);
  expect(personIn(ticket, 'julia', later(24.9))).toEqual(person);
  expect(personIn(ticket, 'julia', later(25))).toBeNull();
  expect(personIn(ticket, 'marcos', NOW)).toBeNull();
});
