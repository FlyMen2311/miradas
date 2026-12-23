import 'reflect-metadata';
import multipart from '@fastify/multipart';
import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { WsAdapter } from '@nestjs/platform-ws';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { appModule } from './app.module';
import type { Config } from './config/env';
import { AUTH } from './modules/identity/auth';
import { mountAuth } from './modules/identity/auth.route';
import { UnexpectedErrorFilter } from './unexpected-error';

const PAGES = ['borrar-cuenta', 'contacto', 'entrar', 'moderacion', 'normas', 'proteccion-menores'];

/** Installed apps are not updated with the server, so all they use lives under /v1 (principle VI). */
export const API_PREFIX = 'v1';

export async function createApp(config: Config): Promise<NestFastifyApplication> {
  // Fastify's request log is off: the API does not record addresses or headers (principle III).
  const app = await NestFactory.create<NestFastifyApplication>(
    appModule(config),
    new FastifyAdapter({ logger: false, trustProxy: config.TRUSTED_PROXIES ?? false }),
    { logger: ['error', 'warn', 'log'] },
  );
  app.useGlobalFilters(new UnexpectedErrorFilter(app.get(HttpAdapterHost).httpAdapter));
  // One file of at most 10 MB: the photo.
  await app.register(multipart, {
    limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 0, parts: 1 },
  });
  // The pages are for people, not for the app: their address has no version.
  app.setGlobalPrefix(API_PREFIX, { exclude: PAGES.flatMap((page) => [page, `${page}/*path`]) });
  app.useWebSocketAdapter(new WsAdapter(app));
  app.enableShutdownHooks();
  mountAuth(app.getHttpAdapter().getInstance(), app.get(AUTH), config.AUTH_URL);
  return app;
}

export function openApiDocument(app: NestFastifyApplication): OpenAPIObject {
  const info = new DocumentBuilder()
    .setTitle('Miradas API')
    .setVersion('1.0.0')
    .setOpenAPIVersion('3.1.0');
  const document = SwaggerModule.createDocument(app, info.build());
  // Bodies are closed: what is not in the contract is not sent, and the generated client can rely on it.
  for (const schema of Object.values(document.components?.schemas ?? {})) {
    if ('type' in schema && schema.type === 'object') schema.additionalProperties = false;
  }
  return document;
}
