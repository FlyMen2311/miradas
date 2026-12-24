import { describe, expect, it } from 'vitest';
import { createTouches } from './touches';

const notice = { kind: 'message', chat: 'a' };

describe('the notice that was touched', () => {
  it('is for the app that is open, once', () => {
    const touches = createTouches();
    const app = touches.enter();
    expect(touches.take(app, null)).toBeNull();
    expect(touches.take(app, notice)).toBe(notice);
    expect(touches.take(app, null)).toBeNull();
  });

  it('goes on to the app that opens when the one that was closing got it', () => {
    const touches = createTouches();
    const closing = touches.enter();
    expect(touches.take(closing, notice)).toBe(notice);
    const opening = touches.enter();
    expect(touches.take(opening, null)).toBe(notice);
    expect(touches.take(opening, null)).toBeNull();
  });

  it('is not for the one that was closing once the other has opened', () => {
    const touches = createTouches();
    const closing = touches.enter();
    const opening = touches.enter();
    expect(touches.take(closing, notice)).toBeNull();
    expect(touches.take(opening, notice)).toBe(notice);
  });

  it('does not open again another day', () => {
    const touches = createTouches();
    touches.take(touches.enter(), notice);
    touches.leave();
    expect(touches.take(touches.enter(), null)).toBeNull();
  });
});
