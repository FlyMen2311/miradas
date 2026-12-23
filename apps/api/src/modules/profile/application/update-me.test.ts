import { describe, expect, it, vi } from 'vitest';
import type { Me } from '../domain/me';
import type { ProfileStore } from './profile-store';
import { UpdateMe } from './update-me';

const NOW = new Date('2026-12-22T12:00:00Z');

function setUp(...reads: Partial<Me>[]) {
  const nothing: Me = { complete: false, secondChance: false, hasPhoto: false };
  const answers = reads.map((read) => ({ ...nothing, ...read }));
  const store = {
    read: vi.fn(async (): Promise<Me> => answers.shift() ?? nothing),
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
  const visible = { hide: vi.fn(async () => {}) };
  return { store, visible, update: new UpdateMe(store, visible, () => NOW) };
}

const birthDate = '1990-05-03';

describe('updating the answers', () => {
  it('hides who withdraws the consent, and withdraws it even if that fails', async () => {
    const { store, visible, update } = setUp({ birthDate, seeks: ['man'] }, { birthDate });
    visible.hide.mockRejectedValue(new Error('down'));
    await update.withdrawSeeks('u');
    expect(store.saveSeeks).toHaveBeenCalledWith('u', null);
    expect(visible.hide).toHaveBeenCalledWith('u');
  });

  it('saves the consent with its date', async () => {
    const { store, update } = setUp({ birthDate }, { birthDate });
    await update.seeks('u', { seeks: ['man'], consentVersion: '2026-12-22' });
    expect(store.saveSeeks).toHaveBeenCalledWith('u', {
      seeks: ['man'],
      consentAt: NOW,
      version: '2026-12-22',
    });
    expect(store.markCompleted).not.toHaveBeenCalled();
  });

  it('remembers when the account becomes complete', async () => {
    const { store, update } = setUp({ birthDate }, { birthDate, complete: true });
    await update.profile('u', { name: 'Ana' });
    expect(store.markCompleted).toHaveBeenCalledWith('u', NOW);
  });
});
