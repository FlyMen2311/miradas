import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Worker } from 'node:worker_threads';
import sharp from 'sharp';
import { afterAll, describe, expect, it } from 'vitest';
import { OnnxPhotoChecker } from '../src/modules/moderation/adapters/onnx-photo-checker';
import { verdictOf } from '../src/modules/moderation/domain/photo-verdict';

// The real ones: `node scripts/fetch-models.mts` brings them.
const checker = new OnnxPhotoChecker({ MODELS_DIR: join(__dirname, '../models') });
const PORTRAIT = readFileSync(join(__dirname, '../../app/.maestro/photo.jpg'));
const drawn = (body: string) =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="#dfe7e4"/>${body}</svg>`,
    ),
  )
    .jpeg()
    .toBuffer();

const SILHOUETTE =
  '<circle cx="400" cy="380" r="150" fill="#4b8f84"/><path d="M120 1000 C120 700 260 600 400 600 C540 600 680 700 680 1000Z" fill="#4b8f84"/>';
const GUN =
  '<g fill="#1d1f21"><rect x="120" y="360" width="540" height="110" rx="12"/><path d="M500 460 L640 460 L700 760 L560 760Z"/><path d="M380 465 h140 v90 a50 50 0 0 1 -50 50 h-50 a50 50 0 0 1 -50 -50z M400 485 v60 a30 30 0 0 0 30 30 h30 a30 30 0 0 0 30 -30 v-60z" fill-rule="evenodd"/><rect x="620" y="335" width="24" height="30"/></g>';

describe('the models that check the photos (spec 007, research D1)', () => {
  afterAll(() => checker.onApplicationShutdown());

  it('publish the portrait of the end-to-end tests', async () => {
    expect(verdictOf(await checker.check(PORTRAIT))).toEqual({ result: 'published' });
  });

  it('refuse a figure without a face', async () => {
    const verdict = verdictOf(await checker.check(await drawn(SILHOUETTE)));
    expect(verdict).toEqual({ result: 'rejected', reason: 'no_face' });
  });

  it('refuse a gun', async () => {
    const verdict = verdictOf(await checker.check(await drawn(GUN)));
    expect(verdict).toEqual({ result: 'rejected', reason: 'violence' });
  });

  it('go on after something that is not a photo', async () => {
    await expect(checker.check(Buffer.from('no'))).rejects.toThrow();
    const verdict = verdictOf(await checker.check(await drawn(SILHOUETTE)));
    expect(verdict).toMatchObject({ reason: 'no_face' });
  });

  it('leave the API standing if their thread ends between photos', async () => {
    await checker.check(PORTRAIT);
    const { worker } = checker as unknown as { worker: Worker };
    // As when it runs out of memory: without anyone listening, this would end the process.
    worker.emit('error', new Error('Out of memory'));
    await worker.terminate();
    expect(verdictOf(await checker.check(PORTRAIT))).toEqual({ result: 'published' });
  });

  it('say so when they are not there', async () => {
    const without = new OnnxPhotoChecker({ MODELS_DIR: '/nowhere' });
    await expect(without.check(await drawn(GUN))).rejects.toThrow();
  });
});
