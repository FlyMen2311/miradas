import { describe, expect, it, vi } from 'vitest';
import { BeVisible } from './be-visible';
import type { VisibilityStore } from './ports';

const NOW = new Date('2026-12-22T12:00:00Z');

function setUp(complete = true, restricted = false) {
  const store = {
    start: vi.fn(async () => {}),
    read: vi.fn(async () => null),
    hide: vi.fn(async () => {}),
    arrive: vi.fn(async () => 'ended' as const),
    place: vi.fn(async () => []),
    forgetSilent: vi.fn(async () => {}),
    togetherNow: vi.fn(async () => []),
    visibleAmong: vi.fn(async () => new Set<string>()),
  } satisfies VisibilityStore;
  const people = {
    read: async () => [{ id: 'u', complete, restricted }],
    blockedWith: async () => new Set<string>(),
    apartFrom: async () => new Set<string>(),
    photoKey: async () => null,
  };
  const recover = { execute: vi.fn(async () => {}) };
  return {
    store,
    recover,
    visible: new BeVisible(
      store,
      people,
      recover,
      () => NOW,
      () => 'id',
    ),
  };
}

describe('becoming visible', () => {
  it('first recovers the blocks of who came back, and does not go on without them', async () => {
    const { store, recover, visible } = setUp();
    recover.execute.mockRejectedValue(new Error('down'));
    await expect(visible.start('u', { minutes: 30 })).rejects.toThrow();
    expect(store.start).not.toHaveBeenCalled();
  });

  it('is refused to whoever is out of sight or suspended, also if it came back with the address', async () => {
    const { store, recover, visible } = setUp(true, true);
    expect(await visible.start('u', { minutes: 30 })).toEqual({ refused: 'UNDER_REVIEW' });
    expect(recover.execute).toHaveBeenCalled();
    expect(store.start).not.toHaveBeenCalled();
  });

  it('ends by itself after the chosen time', async () => {
    const { store, visible } = setUp();
    const started = { id: 'id', until: new Date('2026-12-22T12:30:00Z') };
    expect(await visible.start('u', { minutes: 30 })).toEqual({ started });
    expect(store.start).toHaveBeenCalledWith('u', started);
  });

  it('is not possible before the sign-up is complete', async () => {
    const { store, visible } = setUp(false);
    expect(await visible.start('u', { minutes: 30 })).toEqual({ refused: 'INCOMPLETE' });
    expect(store.start).not.toHaveBeenCalled();
  });

  it('is not possible for another time', async () => {
    const { store, visible } = setUp();
    expect(await visible.start('u', { minutes: 600 })).toEqual({ refused: 'INVALID_MINUTES' });
    expect(store.start).not.toHaveBeenCalled();
  });
});
