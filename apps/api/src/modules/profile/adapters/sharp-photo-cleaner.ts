import { Injectable } from '@nestjs/common';
import sharp from 'sharp';
import type { CleanPhoto, PhotoCleaner } from '../application/photo-ports';

const LONGEST_SIDE = 1600;
/** More than any phone camera the app sends after reducing; stops small files that unpack into gigabytes. */
const MOST_PIXELS = 64_000_000;

/** By the first bytes, not by name or declared type: no other decoder of the library ever sees the file. */
function isPhoto(file: Buffer): boolean {
  const starts = (hex: string) => file.subarray(0, hex.length / 2).toString('hex') === hex;
  const webp =
    file.subarray(0, 4).toString('latin1') === 'RIFF' &&
    file.subarray(8, 12).toString('latin1') === 'WEBP';
  return starts('ffd8ff') || starts('89504e470d0a1a0a') || webp;
}

@Injectable()
export class SharpPhotoCleaner implements PhotoCleaner {
  async clean(file: Buffer): Promise<CleanPhoto | 'not-a-photo' | 'too-large'> {
    if (!isPhoto(file)) return 'not-a-photo';
    try {
      const { width, height } = await sharp(file, { limitInputPixels: false }).metadata();
      if (!width || !height) return 'not-a-photo';
      if (width * height > MOST_PIXELS) return 'too-large';
      // A new JPEG: upright as the phone meant it, and without EXIF, XMP, IPTC or colour profile.
      const { data, info } = await sharp(file, { limitInputPixels: MOST_PIXELS, failOn: 'error' })
        .autoOrient()
        .resize({
          width: LONGEST_SIDE,
          height: LONGEST_SIDE,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .flatten({ background: '#ffffff' })
        .jpeg({ quality: 85 })
        .toBuffer({ resolveWithObject: true });
      return { jpeg: data, width: info.width, height: info.height };
    } catch {
      // Truncated or broken inside.
      return 'not-a-photo';
    }
  }
}
