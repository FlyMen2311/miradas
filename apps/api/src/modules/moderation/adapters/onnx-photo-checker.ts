import { extname, join, resolve } from 'node:path';
import { Worker } from 'node:worker_threads';
import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { CONFIG, type Config } from '../../../config/env';
import type { PhotoChecker } from '../application/ports';
import type { PhotoScores } from '../domain/photo-verdict';
import { harmless, violent } from './phrases.json';

type Answer = { scores: PhotoScores } | { failed: string };

/** Loading the models the first time included. */
const PATIENCE = 60_000;
const FILE = join(
  __dirname,
  extname(__filename) === '.ts' ? 'photo-worker.mts' : 'photo-worker.mjs',
);

function listenUntil(
  worker: Worker,
  event: string,
  then: (value: unknown) => void,
  signal: AbortSignal,
) {
  worker.once(event, then);
  signal.addEventListener('abort', () => worker.off(event, then));
}

/** The models start with the first photo, and again if their thread ends. One photo at a time. */
@Injectable()
export class OnnxPhotoChecker implements PhotoChecker, OnApplicationShutdown {
  private worker?: Worker;

  constructor(@Inject(CONFIG) private readonly config: Pick<Config, 'MODELS_DIR'>) {}

  async check(jpeg: Buffer): Promise<PhotoScores> {
    const worker = this.start();
    const over = new AbortController();
    const once = (event: string, then: (value: unknown) => void) =>
      listenUntil(worker, event, then, over.signal);
    try {
      const answer = await new Promise<Answer>((done, fail) => {
        const timer = setTimeout(() => fail(new Error('It took too long')), PATIENCE);
        over.signal.addEventListener('abort', () => clearTimeout(timer));
        once('message', (answer) => done(answer as Answer));
        once('error', fail);
        once('exit', () => fail(new Error('Its thread ended')));
        worker.postMessage(jpeg);
      });
      if ('failed' in answer) throw new Error(`The photo could not be checked: ${answer.failed}`);
      return answer.scores;
    } catch (error) {
      // A new thread for the next one: this may be waiting still, or without its models.
      await this.stop();
      throw error;
    } finally {
      over.abort();
    }
  }

  async onApplicationShutdown() {
    await this.stop();
  }

  private start(): Worker {
    if (!this.worker) {
      const workerData = { models: resolve(this.config.MODELS_DIR), harmless, violent };
      const worker = new Worker(FILE, { workerData, execArgv: [] });
      // Also between photos: an error nobody listens to would take the whole API down.
      worker.on('error', () => this.forget(worker));
      worker.on('exit', () => this.forget(worker));
      // It does not keep the process alive by itself.
      worker.unref();
      this.worker = worker;
    }
    return this.worker;
  }

  private forget(worker: Worker) {
    if (this.worker === worker) this.worker = undefined;
  }

  private async stop() {
    const { worker } = this;
    this.worker = undefined;
    await worker?.terminate();
  }
}
