import { expect, it, vi } from 'vitest';
import { closeSession } from './close-session';

const hidden = async () => true;

it('forgets the session on the phone only once the server has closed it', async () => {
  const forget = vi.fn(async () => {});
  expect(await closeSession(hidden, async () => new Response('{}', { status: 200 }), forget)).toBe(
    true,
  );
  expect(forget).toHaveBeenCalledTimes(1);
});

it('leaves it open when the server cannot be told', async () => {
  const forget = vi.fn(async () => {});
  expect(await closeSession(hidden, async () => new Response('', { status: 503 }), forget)).toBe(
    false,
  );
  expect(
    await closeSession(
      hidden,
      async () => {
        throw new TypeError('Network request failed');
      },
      forget,
    ),
  ).toBe(false);
  expect(forget).not.toHaveBeenCalled();
});

it('hides the person first, and goes no further if it cannot', async () => {
  const tellServer = vi.fn(async () => new Response('{}', { status: 200 }));
  const forget = vi.fn(async () => {});
  expect(await closeSession(async () => false, tellServer, forget)).toBe(false);
  expect(tellServer).not.toHaveBeenCalled();
  expect(forget).not.toHaveBeenCalled();
});
