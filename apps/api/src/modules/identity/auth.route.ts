import type { FastifyInstance } from 'fastify';
import { logUnexpected } from '../../unexpected-error';
import { AUTH_PATH, type Auth, CLIENT_IP_HEADER } from './auth';

/**
 * The only routes of Better Auth that are served: the ones the app uses. The library has many more (password reset by
 * mail, profile and address changes), and some send mail without passing the limit by address. A new one is added here
 * with its test.
 */
const SERVED = new Set(
  [
    '/email-otp/send-verification-otp',
    '/sign-in/email-otp',
    '/sign-in/social',
    '/link-social',
    '/get-session',
    '/sign-out',
  ].map((path) => `${AUTH_PATH}${path}`),
);

/** Hands the requests of those routes to Better Auth, as its Fastify guide does. */
export function mountAuth(server: FastifyInstance, auth: Auth, baseUrl: string): void {
  server.route({
    method: ['GET', 'POST'],
    url: `${AUTH_PATH}/*`,
    async handler(request, reply) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(request.headers)) {
        for (const one of Array.isArray(value) ? value : [value]) {
          if (one !== undefined) headers.append(name, one);
        }
      }
      headers.set(CLIENT_IP_HEADER, request.ip);
      // The configured address, not the Host header: a request cannot choose where its links point.
      const url = new URL(request.url, baseUrl);
      // Checked on the address as Better Auth will read it, after «..» and the like are resolved.
      if (!SERVED.has(url.pathname)) return reply.status(404).send({ code: 'NOT_FOUND' });
      const response = await auth
        .handler(
          new Request(url, {
            method: request.method,
            headers,
            ...(request.body ? { body: JSON.stringify(request.body) } : {}),
          }),
        )
        .catch(logUnexpected);
      if (!response) return reply.status(500).send({ code: 'INTERNAL' });
      reply.status(response.status);
      for (const [name, value] of response.headers) {
        if (name !== 'set-cookie') reply.header(name, value);
      }
      for (const cookie of response.headers.getSetCookie()) reply.header('set-cookie', cookie);
      return reply.send(response.body ? await response.text() : null);
    },
  });
}
