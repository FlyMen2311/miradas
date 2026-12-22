import type { FastifyInstance } from 'fastify';
import { AUTH_PATH, type Auth, CLIENT_IP_HEADER } from './auth';

/** Hands every request under /v1/auth to Better Auth, as its Fastify guide does. */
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
      const response = await auth.handler(
        new Request(new URL(request.url, baseUrl), {
          method: request.method,
          headers,
          ...(request.body ? { body: JSON.stringify(request.body) } : {}),
        }),
      );
      reply.status(response.status);
      for (const [name, value] of response.headers) {
        if (name !== 'set-cookie') reply.header(name, value);
      }
      for (const cookie of response.headers.getSetCookie()) reply.header('set-cookie', cookie);
      return reply.send(response.body ? await response.text() : null);
    },
  });
}
