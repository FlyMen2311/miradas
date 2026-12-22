import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp, openApiDocument } from '../src/app';
import { contract } from './contract';

type Json = Record<string, unknown>;

/** Replaces every local `$ref` with what it points to, so documents can be compared by meaning. */
function dereference(node: unknown, root: Json): unknown {
  if (Array.isArray(node)) return node.map((item) => dereference(item, root));
  if (node === null || typeof node !== 'object') return node;
  const { $ref, ...rest } = node as Json;
  if (typeof $ref === 'string') {
    const target = $ref
      .replace(/^#\//, '')
      .split('/')
      .reduce<unknown>((at, key) => (at as Json)[key], root);
    return dereference(target, root);
  }
  return Object.fromEntries(
    Object.entries(rest).map(([key, value]) => [key, dereference(value, root)]),
  );
}

/** What a client relies on: paths, methods, operation ids, status codes and the resolved body schemas. */
function surface(document: Json) {
  const paths = dereference(document.paths, document) as Record<string, Record<string, Json>>;
  return Object.fromEntries(
    Object.entries(paths).flatMap(([path, methods]) =>
      Object.entries(methods).map(([method, operation]) => [
        `${method.toUpperCase()} ${path}`,
        {
          operationId: operation.operationId,
          responses: Object.fromEntries(
            Object.entries(operation.responses as Record<string, Json>).map(
              ([status, response]) => [
                status,
                (response.content as Record<string, Json> | undefined)?.['application/json']
                  ?.schema,
              ],
            ),
          ),
        },
      ]),
    ),
  );
}

describe('OpenAPI', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await createApp({
      DATABASE_URL: 'postgres://unused@127.0.0.1:1/unused',
      PORT: 3100,
      HOST: '127.0.0.1',
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('matches the approved contract of spec 001', () => {
    const generated = openApiDocument(app) as unknown as Json;
    expect(surface(generated)).toEqual(surface(contract));
  });

  it('is what openapi.json holds; run `pnpm api:generate` after changing the API', () => {
    const written = JSON.parse(readFileSync(resolve(__dirname, '../openapi.json'), 'utf8'));
    expect(written).toEqual(JSON.parse(JSON.stringify(openApiDocument(app))));
  });
});
