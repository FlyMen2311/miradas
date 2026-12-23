import type { Me } from '../domain/me';
import type { PhotoCleaner, PhotoStore } from './photo-ports';
import type { ProfileStore } from './profile-store';

export type SetPhotoResult =
  { saved: Me } | { refused: 'BIRTH_DATE_REQUIRED' | 'NOT_A_PHOTO' | 'PHOTO_TOO_LARGE' };

/** Saves or changes the photo (story 4). Whatever fails half way, no image is left that nothing remembers. */
export class SetPhoto {
  constructor(
    private readonly profiles: ProfileStore,
    private readonly photos: PhotoStore,
    private readonly cleaner: PhotoCleaner,
    private readonly clock: () => Date,
    /** A random name for each image: it says nothing about whose it is. */
    private readonly newId: () => string,
  ) {}

  async execute(userId: string, file: Buffer): Promise<SetPhotoResult> {
    // Someone under 18 leaves before anything else about them is stored.
    if (!(await this.profiles.read(userId)).birthDate) return { refused: 'BIRTH_DATE_REQUIRED' };
    const clean = await this.cleaner.clean(file);
    if (clean === 'not-a-photo') return { refused: 'NOT_A_PHOTO' };
    if (clean === 'too-large') return { refused: 'PHOTO_TOO_LARGE' };

    const previous = await this.profiles.newPhotoKey(userId);
    const key = `${this.newId()}.jpg`;
    await this.profiles.queueObject(key);
    await this.photos.put(key, clean.jpeg);
    await this.profiles.savePhoto(userId, {
      key,
      width: clean.width,
      height: clean.height,
      bytes: clean.jpeg.length,
    });
    if (previous) await this.remove(previous);

    const me = await this.profiles.read(userId);
    if (me.complete) await this.profiles.markCompleted(userId, this.clock());
    return { saved: me };
  }

  /** If the store does not answer now, the key stays queued and the daily cleanup removes it. */
  private async remove(key: string): Promise<void> {
    try {
      await this.photos.delete(key);
    } catch {
      return;
    }
    await this.profiles.unqueueObject(key);
  }
}
