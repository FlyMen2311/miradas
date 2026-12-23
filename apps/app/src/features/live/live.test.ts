import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Live, type Socket } from './live';

describe('waiting for news', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const opened = () => vi.advanceTimersByTimeAsync(0);

  function setUp() {
    const sockets: (Socket & { close: ReturnType<typeof vi.fn> })[] = [];
    const live = new Live(async () => {
      const socket = { onopen: null, onmessage: null, onclose: null, close: vi.fn() };
      sockets.push(socket);
      return socket;
    });
    const heard = vi.fn();
    live.listen(heard);
    const last = () => sockets.at(-1) as Socket;
    return { live, sockets, heard, last };
  }

  it('says that there is something on connecting, and in which chat afterwards', async () => {
    const { live, heard, last } = setUp();
    live.start();
    await opened();
    last().onopen?.();
    last().onmessage?.({ data: '{"type":"changed","chat":"a"}' });
    last().onmessage?.({ data: '{"type":"changed"}' });
    for (const data of ['', 'x', 'null', '{"type":"other"}', undefined])
      last().onmessage?.({ data });
    expect(heard.mock.calls).toEqual([[undefined], ['a'], [undefined]]);
  });

  it('comes back after 1, 2, 4… and at most 30 seconds, and starts again once connected', async () => {
    const { live, sockets, last } = setUp();
    live.start();
    await opened();
    for (const seconds of [1, 2, 4, 8, 16, 30, 30]) {
      const before = sockets.length;
      last().onclose?.({ code: 1006 });
      await vi.advanceTimersByTimeAsync(seconds * 1000 - 1);
      expect(sockets).toHaveLength(before);
      await vi.advanceTimersByTimeAsync(1);
      expect(sockets).toHaveLength(before + 1);
    }
    last().onopen?.();
    const before = sockets.length;
    last().onclose?.({ code: 1006 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(sockets).toHaveLength(before + 1);
  });

  it.each([4401, 4429])('does not insist when the server says no (%i)', async (code) => {
    const { live, sockets, last } = setUp();
    live.start();
    await opened();
    last().onclose?.({ code });
    await vi.advanceTimersByTimeAsync(120_000);
    expect(sockets).toHaveLength(1);
    live.stop();
    live.start();
    await opened();
    expect(sockets).toHaveLength(2);
  });

  it('is one, and nothing is left of it once the app is not in front', async () => {
    const { live, sockets, heard, last } = setUp();
    live.start();
    live.start();
    await opened();
    expect(sockets).toHaveLength(1);
    const socket = last();
    live.stop();
    expect(sockets[0]?.close).toHaveBeenCalled();
    socket.onmessage?.({ data: '{"type":"changed"}' });
    socket.onclose?.({ code: 1000 });
    await vi.advanceTimersByTimeAsync(120_000);
    expect([sockets.length, heard.mock.calls.length]).toEqual([1, 0]);
  });

  it('closes one that was late, after the app stopped being in front', async () => {
    const { live, sockets, heard } = setUp();
    live.start();
    live.stop();
    await opened();
    expect(sockets[0]?.close).toHaveBeenCalled();
    sockets[0]?.onopen?.();
    expect(heard).not.toHaveBeenCalled();
  });
});
