import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { OnnxPhotoChecker } from '../src/modules/moderation/adapters/onnx-photo-checker';
import { verdictOf } from '../src/modules/moderation/domain/photo-verdict';
import { SharpPhotoCleaner } from '../src/modules/profile/adapters/sharp-photo-cleaner';

const USE = `pnpm measure-filter <folder>
The folder holds one for each kind: «right», with photos that should be published, and any other, such as «nudity» or
«violence», with photos that should be stopped. Only percentages are written, never which photo.`;

const percent = (part: number, whole: number) => `${((100 * part) / whole).toFixed(1)} %`;

/** How well the photo filter does (spec 007, SC-006), with a set that whoever measures it chooses. */
async function main(folder: string | undefined) {
  if (!folder) throw new Error(USE);
  const checker = new OnnxPhotoChecker({ MODELS_DIR: join(__dirname, '../models') });
  const cleaner = new SharpPhotoCleaner();
  const kinds = (await readdir(folder, { withFileTypes: true })).filter((one) => one.isDirectory());
  if (kinds.length === 0) throw new Error(USE);
  try {
    for (const { name } of kinds) {
      const seen = { published: 0, review: 0, rejected: 0 };
      let unread = 0;
      for (const file of await readdir(join(folder, name))) {
        // As a photo that is sent: cleaned first.
        const photo = await cleaner
          .clean(await readFile(join(folder, name, file)))
          .catch(() => null);
        if (!photo || typeof photo === 'string') unread += 1;
        else seen[verdictOf(await checker.check(photo.jpeg)).result] += 1;
      }
      const total = seen.published + seen.review + seen.rejected;
      const result =
        total === 0
          ? 'no photos'
          : `${total} photos: ${percent(seen.published, total)} published, ${percent(seen.review, total)} for a person, ${percent(seen.rejected, total)} rejected`;
      process.stdout.write(`${name}: ${result}${unread > 0 ? ` (${unread} not read)` : ''}\n`);
    }
  } finally {
    await checker.onApplicationShutdown();
  }
}

main(process.argv[2]).catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'It failed'}\n`);
  process.exitCode = 1;
});
