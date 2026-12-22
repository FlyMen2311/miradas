import { type ArgumentsHost, Catch, HttpException, Logger } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';

/**
 * What can be printed of an error nobody expected: its kind, its code and where it happened. Never its message: that of a
 * failed query carries the values it was given, such as an address or who someone wants to meet (FR-012).
 */
export function withoutData(error: unknown): string {
  if (!(error instanceof Error)) return typeof error;
  const { code } = error as { code?: unknown };
  const kind = typeof code === 'string' ? `${error.name} ${code}` : error.name;
  const frames = (error.stack ?? '')
    .replace(error.message, '')
    .split('\n')
    .filter((line) => /^ +at .+:\d+:\d+\)?$/.test(line));
  const cause = error.cause ? [`caused by ${withoutData(error.cause)}`] : [];
  return [kind, ...frames, ...cause].join('\n');
}

const log = new Logger('UnexpectedError');

export const logUnexpected = (error: unknown) => log.error(withoutData(error));

/** Errors meant for the client go on as usual; the rest are printed without their data and answered with a bare 500. */
@Catch()
export class UnexpectedErrorFilter extends BaseExceptionFilter {
  override catch(error: unknown, host: ArgumentsHost): void {
    // Fastify's own, such as a body that is not JSON, carry the status to answer with.
    const status = (error as { statusCode?: unknown } | null)?.statusCode;
    if (error instanceof HttpException || (typeof status === 'number' && status < 500)) {
      super.catch(error, host);
      return;
    }
    logUnexpected(error);
    super.catch(new HttpException({ code: 'INTERNAL' }, 500), host);
  }
}
