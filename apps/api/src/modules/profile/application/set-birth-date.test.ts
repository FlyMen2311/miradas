import { describe, expect, it, vi } from 'vitest';
import type { ProfileStore } from './profile-store';
import { SetBirthDate } from './set-birth-date';

const NOW = new Date('2026-12-22T12:00:00Z');

function setUp(savedDate?: string) {
  const store = {
    read: vi.fn(async () => ({
      complete: false,
      secondChance: false,
      hasPhoto: false,
      ...(savedDate ? { birthDate: savedDate } : {}),
    })),
    saveBirthDate: vi.fn(async () => true),
    saveProfile: vi.fn(async () => {}),
    saveSeeks: vi.fn(async () => {}),
    saveAgeRange: vi.fn(async () => {}),
    markCompleted: vi.fn(async () => {}),
    photoKey: vi.fn(async () => null),
    newPhotoKey: vi.fn(async () => null),
    queueObject: vi.fn(async () => {}),
    savePhoto: vi.fn(async () => {}),
    unqueueObject: vi.fn(async () => {}),
    refuseUnderage: vi.fn(async () => {}),
  } satisfies ProfileStore;
  return { store, setBirthDate: new SetBirthDate(store, () => NOW) };
}

describe('setting the birth date', () => {
  it('refuses someone under 18 for one year from now, saving no date', async () => {
    const { store, setBirthDate } = setUp();
    await expect(setBirthDate.execute('u', '2010-01-01')).resolves.toEqual({ refused: 'underage' });
    expect(store.refuseUnderage).toHaveBeenCalledWith('u', new Date('2027-12-22T12:00:00Z'));
    expect(store.saveBirthDate).not.toHaveBeenCalled();
  });

  it('touches nothing for what is not a date, or once a date is saved', async () => {
    const invalid = setUp();
    await expect(invalid.setBirthDate.execute('u', 'ayer')).resolves.toEqual({
      refused: 'invalid',
    });
    const set = setUp('1990-05-05');
    await expect(set.setBirthDate.execute('u', '2015-01-01')).resolves.toEqual({
      refused: 'already-set',
    });
    for (const { store } of [invalid, set]) {
      expect(store.refuseUnderage).not.toHaveBeenCalled();
      expect(store.saveBirthDate).not.toHaveBeenCalled();
    }
  });

  it('saves an adult’s date', async () => {
    const { store, setBirthDate } = setUp();
    await expect(setBirthDate.execute('u', '1990-05-05')).resolves.toHaveProperty('saved');
    expect(store.saveBirthDate).toHaveBeenCalledWith('u', '1990-05-05');
  });
});
