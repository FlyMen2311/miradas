import type { Person } from '@miradas/api-client';
import { describe, expect, it, vi } from 'vitest';
import { NearbyList, type Page } from './nearby-state';

const person = (id: string): Person => ({ id, ticket: `t-${id}`, name: id.toUpperCase(), age: 30 });
const page = (ids: string, next?: string): Page => ({
  people: [...ids].map(person),
  ...(next ? { next } : {}),
});

function setUp(...answers: (Page | null)[]) {
  const read = vi.fn(async (_after?: string): Promise<Page | null> => answers.shift() ?? null);
  const list = new NearbyList(read);
  const ids = () =>
    list.state.status === 'ready' ? list.state.people.map(({ id }) => id).join('') : null;
  return { list, read, ids };
}

describe('the list of «Cerca»', () => {
  it('starts loading, then has the people or nobody', async () => {
    const { list, ids } = setUp(page('ab'), page(''));
    expect(list.state).toEqual({ status: 'loading' });
    await list.refresh();
    expect(ids()).toBe('ab');
    await list.refresh();
    expect(ids()).toBe('');
  });

  it('says it failed only if there is nothing to show', async () => {
    const { list, ids } = setUp(null, page('a'), null);
    await list.refresh();
    expect(list.state).toEqual({ status: 'error' });
    await list.refresh();
    await list.refresh();
    expect(ids()).toBe('a');
  });

  it('adds the next page once, and a refresh reads as many again', async () => {
    const { list, read, ids } = setUp(page('ab', 'b'), page('cd'), page('ab', 'b'), page('ce'));
    await list.refresh();
    await Promise.all([list.more(), list.more()]);
    expect(ids()).toBe('abcd');
    expect(read).toHaveBeenCalledTimes(2);
    await list.more();
    expect(read).toHaveBeenCalledTimes(2);
    await list.refresh();
    expect(ids()).toBe('abce');
  });

  it('keeps what there was if a refresh fails halfway', async () => {
    const { list, ids } = setUp(page('ab', 'b'), page('cd'), page('ax', 'x'), null);
    await list.refresh();
    await list.more();
    await list.refresh();
    expect(ids()).toBe('abcd');
  });

  it('does not bring back who was taken out while it was being read', async () => {
    let answer = (_: Page) => {};
    const list = new NearbyList(
      vi
        .fn<() => Promise<Page | null>>()
        .mockResolvedValueOnce(page('ab'))
        .mockReturnValueOnce(
          new Promise((resolve) => {
            answer = resolve;
          }),
        ),
    );
    await list.refresh();
    const reading = list.refresh();
    list.drop('a');
    answer(page('ab'));
    await reading;
    expect(list.state).toEqual({ status: 'ready', people: [person('b')] });
  });

  it('forgets everyone at once', async () => {
    const { list } = setUp(page('ab'));
    await list.refresh();
    list.clear();
    expect(list.state).toEqual({ status: 'loading' });
  });
});
