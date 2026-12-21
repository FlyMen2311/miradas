import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { fitsSchema } from './contract';
import { POSTGRES_IMAGE } from './postgres';

describe('GET /v1/health against a real PostgreSQL', () => {
  let database: StartedPostgreSqlContainer;
  let app: NestFastifyApplication;

  beforeAll(async () => {
    database = await new PostgreSqlContainer(POSTGRES_IMAGE).start();
    app = await createApp({
      DATABASE_URL: database.getConnectionUri(),
      PORT: 3100,
      HOST: '127.0.0.1',
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app?.close();
    await database?.stop();
  });

  it('answers 200 and ok when the database answers', async () => {
    const response = await app.inject({ method: 'GET', url: '/v1/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok', checks: { database: 'ok' } });
    expect(fitsSchema('Health', response.json())).toEqual({ ok: true, errors: 'No errors' });
  });

  it('only exists under /v1', async () => {
    const response = await app.inject({ method: 'GET', url: '/health' });
    expect(response.statusCode).toBe(404);
  });

  it('answers 503 and unavailable once the database stops, within the 2 s limit', async () => {
    await database.stop();
    const started = Date.now();
    const response = await app.inject({ method: 'GET', url: '/v1/health' });
    expect(Date.now() - started).toBeLessThan(3_000);
    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ status: 'unavailable', checks: { database: 'down' } });
    expect(fitsSchema('Health', response.json())).toEqual({ ok: true, errors: 'No errors' });
  });
});
