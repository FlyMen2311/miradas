import { describe, expect, it } from 'vitest';
import { isTagged, opens, shouldExplain, withdrawn } from './notice';

const chat = '5e0c2f0e-6f1c-4c39-9f0d-1f1c5e8a7b10';

describe('touching a notice', () => {
  it('opens what it announces', () => {
    for (const kind of ['look', 'mutual', 'again']) expect(opens({ kind, chat })).toBe('/miradas');
    expect(opens({ kind: 'coincidence' })).toBe('/cerca');
    expect(opens({ kind: 'account' })).toBe('/perfil');
    expect(opens({ kind: 'message', chat })).toEqual({
      pathname: '/miradas/[id]',
      params: { id: chat, from: 'notice' },
    });
  });

  it('opens the list, or nothing, with data that is not ours', () => {
    expect(opens({ kind: 'message', chat: '../perfil/borrar' })).toBe('/miradas');
    for (const data of [null, undefined, 'x', {}, { kind: 'borrar' }])
      expect(opens(data)).toBeNull();
  });
});

describe('taking a notice away', () => {
  it('knows the ones the server names, on both systems', () => {
    expect(withdrawn({ withdraw: 'look' })).toBe('look');
    for (const data of [null, {}, { withdraw: 1 }]) expect(withdrawn(data)).toBeNull();
    const tag = `message:${chat}`;
    expect(isTagged(tag, tag)).toBe(true);
    const android = `expo-notifications://foreign_notifications?tag=message%3A${chat}&id=0`;
    expect(isTagged(android, tag)).toBe(true);
    expect(isTagged(android, 'message')).toBe(false);
    // The one that says that one is visible stays (FR-013).
    expect(isTagged('expo-notifications://foreign_notifications?id=7', tag)).toBe(false);
  });
});

describe('asking', () => {
  it('is explained once, and never when the phone has already decided', () => {
    expect(shouldExplain('ask', false)).toBe(true);
    expect(shouldExplain('ask', true)).toBe(false);
    expect(shouldExplain('allowed', false)).toBe(false);
    expect(shouldExplain('blocked', false)).toBe(false);
  });
});
