import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp, openApiDocument } from '../src/app';
import { testConfig } from './config';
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

/** Descriptions are for readers: they are not part of what a client relies on. */
function withoutDescriptions(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutDescriptions);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key, inner]) => key !== 'description' || typeof inner !== 'string')
      .map(([key, inner]) => [key, withoutDescriptions(inner)]),
  );
}

/** What a client relies on: paths, methods, operation ids, parameters, status codes and the resolved body schemas. */
function surface(document: Json) {
  const paths = dereference(document.paths, document) as Record<string, Record<string, Json>>;
  return Object.fromEntries(
    Object.entries(paths).flatMap(([path, { parameters: shared, ...methods }]) =>
      Object.entries(methods).map(([method, operation]) => [
        `${method.toUpperCase()} ${path}`,
        {
          operationId: operation.operationId,
          parameters: [shared, operation.parameters].flatMap((list) =>
            ((list ?? []) as unknown as Json[]).map(({ name, in: place, required, schema }) => ({
              name,
              in: place,
              required: required ?? false,
              schema,
            })),
          ),
          responses: Object.fromEntries(
            Object.entries(operation.responses as Record<string, Json>).map(
              ([status, response]) => [
                status,
                withoutDescriptions(
                  (response.content as Record<string, Json> | undefined)?.['application/json']
                    ?.schema,
                ),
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
    app = await createApp(testConfig());
  });

  afterAll(async () => {
    await app?.close();
  });

  it('serves the operations of the approved contracts, all of them and no other', () => {
    const generated = surface(openApiDocument(app) as unknown as Json);
    expect(generated).toEqual(surface(contract));
  });

  it('is what openapi.json holds; run `pnpm api:generate` after changing the API', () => {
    const written = JSON.parse(readFileSync(resolve(__dirname, '../openapi.json'), 'utf8'));
    expect(written).toEqual(JSON.parse(JSON.stringify(openApiDocument(app))));
  });
});
