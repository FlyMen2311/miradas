import type { IncomingMessage } from 'node:http';
import { Inject, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { type OnGatewayConnection, WebSocketGateway } from '@nestjs/websockets';
import type { WebSocket } from 'ws';
import type { Database } from '../../../db/database';
import { DATABASE } from '../../../db/database.module';
import { AUTH, type Auth } from '../../identity/auth';
import { signedIn } from '../../identity/session.guard';
import { restricted } from '../../identity/standing';
import type { Notices } from '../application/ports';

const EVERY = 60_000;
const PER_PERSON = 5;
/** Close codes of our own: the app does not come back with a session that is no longer valid. */
const NO_SESSION = 4401;
const TOO_MANY = 4429;
/** The standard «try again later»: the session could not be checked. */
const LATER = 1013;

type Phone = { socket: WebSocket; cookie: string | undefined; answers: boolean };

/**
 * Where open apps wait for news (research D2). It says that there is something, never what: the messages have a single
 * way, the API. What the phone sends is ignored.
 */
@WebSocketGateway({ path: '/v1/live', maxPayload: 1024 })
export class LiveGateway
  implements Notices, OnGatewayConnection, OnApplicationBootstrap, OnModuleDestroy
{
  private readonly log = new Logger('Live');
  private readonly phones = new Map<string, Set<Phone>>();
  private timer?: NodeJS.Timeout;

  constructor(
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(DATABASE) private readonly db: Database,
  ) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => void this.check(), EVERY);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
    for (const phones of this.phones.values()) for (const { socket } of phones) socket.terminate();
  }

  async handleConnection(socket: WebSocket, request: IncomingMessage): Promise<void> {
    // One that breaks is closed on its own; without this it would stop the API.
    socket.on('error', () => socket.terminate());
    const { cookie } = request.headers;
    const userId = await this.whose(cookie);
    if (!userId) return socket.close(userId === null ? NO_SESSION : LATER);
    if (socket.readyState !== socket.OPEN) return;

    const phone: Phone = { socket, cookie, answers: true };
    const phones = this.phones.get(userId) ?? new Set();
    this.phones.set(userId, phones.add(phone));
    socket.on('pong', () => {
      phone.answers = true;
    });
    socket.on('close', () => {
      phones.delete(phone);
      if (phones.size === 0 && this.phones.get(userId) === phones) this.phones.delete(userId);
    });
    const [oldest] = phones;
    if (phones.size > PER_PERSON && oldest) {
      phones.delete(oldest);
      oldest.socket.close(TOO_MANY);
    }
  }

  tell(people: string[], chat: string): void {
    const notice = JSON.stringify({ type: 'changed', chat });
    for (const person of new Set(people)) {
      for (const { socket } of this.phones.get(person) ?? []) socket.send(notice, () => {});
    }
  }

  cut(person: string): void {
    for (const { socket } of this.phones.get(person) ?? []) socket.close(NO_SESSION);
  }

  /** Every minute: closes those that no longer answer and those whose session has ended. */
  async check(): Promise<void> {
    const open = [...this.phones].flatMap(([userId, phones]) =>
      [...phones].map((phone) => ({ userId, phone })),
    );
    for (const { userId, phone } of open) {
      if (!phone.answers) {
        phone.socket.terminate();
        continue;
      }
      phone.answers = false;
      phone.socket.ping(() => {});
      const now = await this.whose(phone.cookie);
      if (now !== undefined && now !== userId) phone.socket.close(NO_SESSION);
    }
  }

  /** Null without a valid session, undefined if it could not be known. */
  private async whose(cookie: string | undefined): Promise<string | null | undefined> {
    try {
      const userId = await signedIn(this.auth, cookie);
      if (!userId) return null;
      // Suspended: nothing here is for them any more (spec 007).
      return (await restricted(this.db, [userId])).get(userId) === 'suspended' ? null : userId;
    } catch {
      // Not why: an error's own text can carry someone's data.
      this.log.error('A session could not be checked');
      return undefined;
    }
  }
}
