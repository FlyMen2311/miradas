import { describe, expect, it } from 'vitest';
import {
  initialPhoto,
  type PhotoEvent,
  type PhotoState,
  photoReducer,
  photoResult,
  smallerSide,
} from './photo-state';

const run = (...events: PhotoEvent[]): PhotoState => events.reduce(photoReducer, initialPhoto);
const picked: PhotoEvent = { type: 'picked', uri: 'file:///a.jpg' };

describe('choosing and saving the photo', () => {
  it('shows the chosen one before saving it', () => {
    expect(run(picked)).toMatchObject({ uri: 'file:///a.jpg', busy: false, error: null });
    expect(run(picked, { type: 'save' }).busy).toBe(true);
    expect(run(picked, { type: 'discard' }).uri).toBeNull();
  });

  it('saves nothing that was not chosen', () => {
    expect(run({ type: 'save' }).busy).toBe(false);
  });

  it('keeps the chosen photo when saving fails, unless the photo itself is the problem', () => {
    const saving: PhotoEvent[] = [picked, { type: 'save' }];
    expect(run(...saving, { type: 'failed', error: 'offline' })).toMatchObject({
      uri: 'file:///a.jpg',
      busy: false,
      error: 'offline',
    });
    for (const error of ['notAPhoto', 'tooLarge'] as const) {
      expect(run(...saving, { type: 'failed', error })).toMatchObject({ uri: null, error });
    }
  });

  it('explains a refused camera, leaving the gallery usable', () => {
    expect(run({ type: 'failed', error: 'noCamera' })).toMatchObject({
      uri: null,
      error: 'noCamera',
    });
    expect(run({ type: 'failed', error: 'noCamera' }, picked).error).toBeNull();
  });

  it('ignores taps while the photo travels', () => {
    const state = run(picked, { type: 'save' }, { type: 'discard' }, { type: 'save' });
    expect(state).toMatchObject({ uri: 'file:///a.jpg', busy: true });
  });
});

describe('the answer to an upload', () => {
  it('names what went wrong', () => {
    expect(photoResult(200)).toBe('saved');
    expect(photoResult(415)).toBe('notAPhoto');
    expect(photoResult(413)).toBe('tooLarge');
    expect(photoResult(401)).toBe('signed-out');
    expect(photoResult(500)).toBe('offline');
    expect(photoResult(undefined)).toBe('offline');
  });
});

describe('reducing before upload', () => {
  it('brings the longest side to 1600, and never enlarges', () => {
    expect(smallerSide(4000, 3000)).toEqual({ width: 1600 });
    expect(smallerSide(3000, 4000)).toEqual({ height: 1600 });
    expect(smallerSide(1600, 900)).toBeNull();
  });
});
