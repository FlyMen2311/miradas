import { describe, expect, it } from 'vitest';
import { placeOf, readPlace } from './chat-place';
import { mustWaitForAnswer, parseText, secondsToWait } from './message';

const NOW = new Date('2026-12-23T12:00:00Z');
const ID = '3d9c1b5e-6f0a-4c56-9f43-0a4c7f1f2b11';
const ago = (seconds: number) => new Date(NOW.getTime() - seconds * 1000);

describe('the text of a message', () => {
  it('is trimmed, and keeps its emojis and line breaks', () => {
    expect(parseText({ text: '  Hola 👩‍👩‍👧\r\n¿qué tal?\n ' })).toBe('Hola 👩‍👩‍👧\n¿qué tal?');
  });

  it('has from 1 to 1,000 characters, whatever each takes', () => {
    expect(parseText({ text: '🙂'.repeat(1000) })).toBe('🙂'.repeat(1000));
    expect(parseText({ text: `  ${'a'.repeat(1000)}  ` })).toBe('a'.repeat(1000));
    expect(parseText({ text: '🙂'.repeat(1001) })).toBeNull();
  });

  it.each([
    [undefined],
    [null],
    ['Hola'],
    [{}],
    [{ text: 7 }],
    [{ text: '' }],
    [{ text: ' \n ' }],
    [{ text: '\u200b\u200d' }],
    [{ text: 'a\u0000b' }],
    [{ text: 'a\u001b[31m' }],
    [{ text: '\ud83d' }],
    [{ text: 'Hola', photo: 'x' }],
  ])('is not %j', (body) => {
    expect(parseText(body)).toBeNull();
  });
});

describe('writing too much', () => {
  it('waits until the oldest of the last 30 is a minute old', () => {
    const sent = Array.from({ length: 30 }, (_, index) => ago(index + 1));
    expect(secondsToWait(sent.slice(1), NOW)).toBe(0);
    expect(secondsToWait(sent, NOW)).toBe(30);
    expect(secondsToWait([...sent.slice(1), ago(60)], NOW)).toBe(0);
  });

  it('waits for an answer after 10, but not once there has been one', () => {
    expect(mustWaitForAnswer({ mine: 9, theirs: 0 })).toBe(false);
    expect(mustWaitForAnswer({ mine: 10, theirs: 0 })).toBe(true);
    expect(mustWaitForAnswer({ mine: 500, theirs: 1 })).toBe(false);
  });
});

describe('where a list of chats goes on', () => {
  it('is read back as it was given, with and without messages', () => {
    for (const place of [{ id: ID, lastAt: NOW }, { id: ID }]) {
      expect(readPlace(placeOf(place))).toEqual(place);
    }
  });

  it.each(['', ID, `~${ID}x`, `ayer~${ID}`, `2026-13-01T00:00:00.000Z~${ID}`])(
    'is not «%s»',
    (place) => {
      expect(readPlace(place)).toBeNull();
    },
  );
});
