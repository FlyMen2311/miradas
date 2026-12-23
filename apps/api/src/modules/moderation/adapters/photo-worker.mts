import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';
import * as ort from 'onnxruntime-web';
import sharp from 'sharp';
import type { PhotoScores } from '../domain/photo-verdict.js';

/**
 * The three models, in a thread of their own: they take about a second for each photo, and the API answers meanwhile
 * (spec 007, research D1). Everything stays in this machine.
 */
type Phrase = { numbers: number[] };
type Data = { models: string; harmless: Phrase[]; violent: Phrase[] };

const { models, harmless, violent } = workerData as Data;
/** Of SigLIP itself: how much closer has to be a phrase to be the one. */
const SCALE = 117.33;
const SIDE = 224;
const FACE_SIDE = 640;
const FACE_STRIDES = [8, 16, 32];

ort.env.wasm.numThreads = 1;

const open = async (name: string) =>
  ort.InferenceSession.create(await readFile(join(models, name)));
const sessions = Promise.all([open('nudity.onnx'), open('scene.onnx'), open('face.onnx')]);
// Told with each photo, not here: without this it would end the thread first.
sessions.catch(() => undefined);

/** One plane for each colour, as the models read them. */
function planes(pixels: Buffer, value: (at: number, colour: number) => number): Float32Array {
  const size = pixels.length / 3;
  const all = new Float32Array(pixels.length);
  for (let colour = 0; colour < 3; colour += 1) {
    for (let at = 0; at < size; at += 1) all[colour * size + at] = value(at * 3, colour);
  }
  return all;
}

const image = (jpeg: Buffer, side: number, fit: 'fill' | 'contain') =>
  sharp(jpeg)
    .resize(side, side, { fit })
    .toColourspace('srgb')
    .removeAlpha()
    .raw()
    .toBuffer();

async function run(session: ort.InferenceSession, input: Float32Array, side: number) {
  const [name = ''] = session.inputNames;
  return session.run({ [name]: new ort.Tensor('float32', input, [1, 3, side, side]) });
}

const values = (result: ort.InferenceSession.ReturnType, name: string) =>
  result[name]?.data as Float32Array;

async function scores(jpeg: Buffer): Promise<PhotoScores> {
  const [nudity, scene, face] = await sessions;

  const small = await image(jpeg, SIDE, 'fill');
  const input = planes(small, (at, colour) => (small[at + colour] ?? 0) / 127.5 - 1);
  const [normal = 0, nude = 0] = values(await run(nudity, input, SIDE), nudity.outputNames[0] ?? '');

  const seen = values(await run(scene, input, SIDE), 'pooler_output');
  const length = Math.hypot(...seen);
  const closeness = ({ numbers }: Phrase) =>
    SCALE * numbers.reduce((sum, value, at) => sum + (value * (seen[at] ?? 0)) / length, 0);
  const [calm, harm] = [harmless.map(closeness), violent.map(closeness)];
  const top = Math.max(...calm, ...harm);
  const weight = (all: number[]) => all.reduce((sum, value) => sum + Math.exp(value - top), 0);
  const violence = weight(harm) / (weight(calm) + weight(harm));

  const large = await image(jpeg, FACE_SIDE, 'contain');
  // This one takes blue first, and the values as they are.
  const found = await run(face, planes(large, (at, colour) => large[at + 2 - colour] ?? 0), FACE_SIDE);
  let best = 0;
  for (const stride of FACE_STRIDES) {
    const [is, there] = [values(found, `cls_${stride}`), values(found, `obj_${stride}`)];
    for (let at = 0; at < is.length; at += 1) {
      best = Math.max(best, Math.sqrt((is[at] ?? 0) * (there[at] ?? 0)));
    }
  }
  return { face: Math.min(1, best), nudity: 1 / (1 + Math.exp(normal - nude)), violence };
}

parentPort?.on('message', async (jpeg: Uint8Array) => {
  try {
    parentPort?.postMessage({ scores: await scores(Buffer.from(jpeg)) });
  } catch (error) {
    // Its kind, not its text, which could carry something of the photo.
    parentPort?.postMessage({ failed: error instanceof Error ? error.name : 'Error' });
  }
});
