export const PHOTO_STORE = Symbol('PhotoStore');
export const PHOTO_CLEANER = Symbol('PhotoCleaner');

/** Where the images are kept, by key. */
export interface PhotoStore {
  /** A JPEG, if nothing else is said. */
  put(key: string, file: Buffer, type?: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
}

export type CleanPhoto = { jpeg: Buffer; width: number; height: number };

/** Turns an uploaded file into a new image that carries nothing the original had besides the picture (FR-005). */
export interface PhotoCleaner {
  clean(file: Buffer): Promise<CleanPhoto | 'not-a-photo' | 'too-large'>;
}
