import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ApiParam, ApiQuery, ApiResponse } from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';
import { isUuid } from '../domain/visibility';

/** What every route that shows people shares. */
export const Id = () => ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } });

export const After = () =>
  ApiQuery({ name: 'after', required: false, schema: { type: 'string', format: 'uuid' } });

export const PhotoResponse = () =>
  ApiResponse({
    status: 200,
    content: { 'image/jpeg': { schema: { type: 'string', format: 'binary' } } },
  });

export function pageAfter(after: unknown): string | undefined {
  if (after === undefined || isUuid(after)) return after;
  throw new BadRequestException({ code: 'INVALID_PAGE' });
}

/** The same for all: who blocked, who no longer fits, what ended and what never was cannot be told apart. */
export const notFound = () => new NotFoundException({ code: 'NOT_FOUND' });

export async function sendPhoto(reply: FastifyReply, jpeg: Buffer | null): Promise<void> {
  if (!jpeg) throw notFound();
  await reply
    .header('content-type', 'image/jpeg')
    .header('cache-control', 'private, no-store')
    .send(jpeg);
}
