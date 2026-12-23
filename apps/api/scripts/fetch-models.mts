import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * The models that check the photos (spec 007, research D1), each at a fixed version and with its fingerprint: a file
 * that changed is not used. `node scripts/fetch-models.mts [folder]`, `models` if nothing is said.
 */
const MODELS = [
  {
    name: 'nudity.onnx',
    from: 'onnx-community/nsfw_image_detection-ONNX/resolve/1ceb3c7fe1e9f3f2507e6df577437f23a9149fd5/onnx/model_quantized.onnx',
    sha256: 'd9afb1e057104e6cc8616d174f0f6a8b8b0389c839eea7d5efa4bdf1a77efd27',
  },
  {
    name: 'scene.onnx',
    from: 'Xenova/siglip-base-patch16-224/resolve/4649052661e53c7000355844105f8a1792088239/onnx/vision_model_quantized.onnx',
    sha256: 'ef14a954f3d57e1806666432bd9785004c1dc27100aa260eee0cb0f10a5de058',
  },
  {
    name: 'face.onnx',
    from: 'opencv/face_detection_yunet/resolve/3cc26e7f1014a5ee5d74a42acee58bafc9d0a310/face_detection_yunet_2023mar.onnx',
    sha256: '8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4',
  },
];
const ATTEMPTS = 4;

const print = (data: Buffer) => createHash('sha256').update(data).digest('hex');

async function download(from: string): Promise<Buffer> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const answer = await fetch(`https://huggingface.co/${from}`);
      if (!answer.ok) throw new Error(`It answered ${answer.status}`);
      return Buffer.from(await answer.arrayBuffer());
    } catch (error) {
      if (attempt === ATTEMPTS) throw error;
      await new Promise((done) => setTimeout(done, attempt * 5_000));
    }
  }
}

async function main(folder = 'models') {
  await mkdir(folder, { recursive: true });
  for (const { name, from, sha256 } of MODELS) {
    const path = join(folder, name);
    const kept = await readFile(path).catch(() => null);
    if (kept && print(kept) === sha256) continue;
    const data = await download(from);
    if (print(data) !== sha256) throw new Error(`${name} is not the file it should be`);
    // Whole or not at all.
    await writeFile(`${path}.part`, data);
    await rename(`${path}.part`, path);
    process.stdout.write(`${name}\n`);
  }
}

main(process.argv[2]).catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'It failed'}\n`);
  process.exitCode = 1;
});
