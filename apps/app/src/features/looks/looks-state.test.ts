import type { Looks } from '@miradas/api-client';
import { describe, expect, it, vi } from 'vitest';
import { LooksCounts, sentAs, totalNew } from './looks-state';

const counts = (received = 0, mutual = 0, left = 5, unreadChats = 0): Looks => ({
  received,
  mutual,
  unreadChats,
  left,
});

function setUp(...answers: (Looks | null)[]) {
  const store = new LooksCounts(async () => answers.shift() ?? null);
  const listener = vi.fn();
  store.subscribe(listener);
  return { store, listener };
}

describe('how many looks there are', () => {
  it('knows nothing until the server says, and tells only of changes', async () => {
    const { store, listener } = setUp(counts(1), counts(1), counts(2), null);
    expect(store.state).toBeUndefined();
    await store.refresh();
    await store.refresh();
    expect(listener).toHaveBeenCalledTimes(1);
    await store.refresh();
    expect(store.state).toEqual(counts(2));
    // A failure does not take away what was known.
    await store.refresh();
    expect(store.state).toEqual(counts(2));
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('forgets on signing out, also what was still on its way', async () => {
    const { store } = setUp(counts(3));
    const late = store.refresh();
    store.clear();
    await late;
    expect(store.state).toBeUndefined();
  });

  it('counts in the menu what is to be answered and who is new', () => {
    expect([totalNew(undefined), totalNew(counts()), totalNew(counts(2, 1))]).toEqual([0, 0, 3]);
    expect(totalNew(counts(2, 1, 5, 4))).toBe(7);
  });
});

describe('sending a look', () => {
  it('tells apart having none left, being too late and having failed', () => {
    expect([204, 429, 404, 500, undefined].map(sentAs)).toEqual([
      'sent',
      'none left',
      'gone',
      'failed',
      'failed',
    ]);
  });
});
