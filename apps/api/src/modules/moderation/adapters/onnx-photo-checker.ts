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

/** The models start with the first photo, and again if their thread ends. One photo at a time. */
@Injectable()
export class OnnxPhotoChecker implements PhotoChecker, OnApplicationShutdown {
  private worker?: Worker;

  constructor(@Inject(CONFIG) private readonly config: Pick<Config, 'MODELS_DIR'>) {}

  async check(jpeg: Buffer): Promise<PhotoScores> {
    const worker = this.start();
    try {
      const answer = await new Promise<Answer>((done, fail) => {
        const timer = setTimeout(() => fail(new Error('It took too long')), PATIENCE);
        const end = () => clearTimeout(timer);
        worker.once('message', (value: Answer) => done(value));
        worker.once('message', end);
        worker.once('error', (error) => fail(error));
        worker.once('exit', () => fail(new Error('Its thread ended')));
        worker.once('exit', end);
        worker.postMessage(jpeg);
      });
      if ('failed' in answer) throw new Error(`The photo could not be checked: ${answer.failed}`);
      return answer.scores;
    } catch (error) {
      // A new thread for the next one: this may be waiting still, or without its models.
      await this.stop();
      throw error;
    } finally {
      for (const event of ['message', 'error', 'exit']) worker.removeAllListeners(event);
    }
  }

  async onApplicationShutdown() {
    await this.stop();
  }

  private start(): Worker {
    if (!this.worker) {
      const workerData = { models: resolve(this.config.MODELS_DIR), harmless, violent };
      this.worker = new Worker(FILE, { workerData, execArgv: [] });
      // It does not keep the process alive by itself.
      this.worker.unref();
    }
    return this.worker;
  }

  private async stop() {
    const { worker } = this;
    this.worker = undefined;
    await worker?.terminate();
  }
}
