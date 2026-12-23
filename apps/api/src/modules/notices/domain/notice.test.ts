import { describe, expect, it } from 'vitest';
import { type Kind, nextTry, parsePhone, parseSettings, pushOf, wants } from './notice';

const expiresAt = new Date('2026-12-24T12:00:00Z');
const KINDS: Kind[] = ['look', 'mutual', 'again', 'message', 'coincidence', 'account'];

describe('what a notice says', () => {
  it('is one of six fixed texts, and which chat to open only where there is one', () => {
    const said = KINDS.map((kind) => pushOf({ kind, about: 'x', expiresAt }));
    expect(said.map(({ text }) => text)).toEqual([
      'Alguien te ha mirado',
      'Os habéis mirado',
      'Os habéis vuelto a cruzar',
      'Tienes un mensaje nuevo',
      'Has coincidido con alguien',
      'Hay novedades sobre tu cuenta',
    ]);
    expect(said.map(({ data }) => data.chat)).toEqual([
      undefined,
      'x',
      'x',
      'x',
      undefined,
      undefined,
    ]);
  });

  it('takes the place of the one before: one for each chat and one for each other kind', () => {
    const tag = (kind: Kind, about: string) => pushOf({ kind, about, expiresAt }).tag;
    expect(tag('message', 'a')).toBe(tag('message', 'a'));
    expect(tag('message', 'a')).not.toBe(tag('message', 'b'));
    expect(tag('look', 'a')).toBe(tag('look', 'b'));
    expect(new Set(KINDS.map((kind) => tag(kind, 'a'))).size).toBe(6);
  });
});

describe('what each person wants', () => {
  it('turns off its own kinds, and never those of the account', () => {
    const none = { looks: false, messages: false, coincidences: false };
    expect(KINDS.filter((kind) => wants(none, kind))).toEqual(['account']);
    expect(KINDS.filter((kind) => wants({ ...none, looks: true }, kind))).toEqual([
      'look',
      'mutual',
      'again',
      'account',
    ]);
  });
});

describe('after a failure', () => {
  it('waits longer each time, up to half an hour', () => {
    const wait = (tries: number) => nextTry(tries, expiresAt).getTime() - expiresAt.getTime();
    expect([wait(0), wait(1), wait(2), wait(40)]).toEqual([5_000, 10_000, 20_000, 30 * 60_000]);
  });
});

describe('what the app sends', () => {
  it('is a phone, or nothing', () => {
    const phone = { platform: 'android', token: 'c1:APA91b-x_y' };
    expect(parsePhone(phone)).toEqual(phone);
    for (const bad of [
      null,
      { platform: 'web', token: 'a' },
      { ...phone, token: '' },
      { ...phone, token: '../a' },
      { ...phone, token: 'a'.repeat(4097) },
      { ...phone, more: 1 },
    ]) {
      expect(parsePhone(bad)).toBeNull();
    }
  });

  it('is the three settings, or nothing', () => {
    const settings = { looks: true, messages: false, coincidences: true };
    expect(parseSettings(settings)).toEqual(settings);
    expect(parseSettings({ looks: true, messages: false })).toBeNull();
    expect(parseSettings({ ...settings, looks: 1 })).toBeNull();
    expect(parseSettings({ ...settings, account: false })).toBeNull();
  });
});
