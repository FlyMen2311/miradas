import { expo } from '@better-auth/expo';
import { Logger } from '@nestjs/common';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { emailOTP } from 'better-auth/plugins';
import { eq } from 'drizzle-orm';
import type { Clock } from '../../clock';
import type { Config } from '../../config/env';
import type { Database } from '../../db/database';
import * as schema from '../../db/schema';
import { isBlockedEmail } from './blocks';
import { takeMailSend } from './mail-limit';
import type { Mailer } from './mailer';

export const AUTH = Symbol('Auth');
/** Every route of Better Auth, under the API's version (principle VI). */
export const AUTH_PATH = '/v1/auth';
/** Set by the server from the connection, replacing whatever the client sent: the key of the limits by address. */
export const CLIENT_IP_HEADER = 'x-client-ip';

const DAY = 24 * 60 * 60;
const log = new Logger('Auth');

export function createAuth(config: Config, db: Database, mailer: Mailer, clock: Clock) {
  const seen = (userId: string) =>
    db.update(schema.user).set({ lastSeenAt: clock() }).where(eq(schema.user.id, userId));
  return betterAuth({
    baseURL: config.AUTH_URL,
    basePath: AUTH_PATH,
    secret: config.AUTH_SECRET,
    database: drizzleAdapter(db, { provider: 'pg', schema }),
    // Nothing about the people or the server is sent anywhere.
    telemetry: { enabled: false },
    // The library's messages can carry what was being handled: only the message itself is printed (FR-012).
    logger: {
      level: 'error',
      log: (level, message) => {
        if (level === 'warn') log.warn(message);
        else log.error(message);
      },
    },
    // The app's scheme; Expo Go's too while the API is a local one.
    trustedOrigins: ['miradas://', ...(config.AUTH_URL.startsWith('http://') ? ['exp://'] : [])],
    session: {
      // 90 days without opening the app; each use, at most once a day, starts them again.
      expiresIn: 90 * DAY,
      updateAge: DAY,
    },
    account: { accountLinking: { disableImplicitLinking: true } },
    rateLimit: { enabled: true, storage: 'database' },
    advanced: { ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] } },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            // Whoever was refused for their age does not get a new account for a year (FR-002).
            if (await isBlockedEmail(db, config.IDENTITY_HASH_KEY, user.email, clock())) {
              throw new APIError('FORBIDDEN', {
                code: 'UNDERAGE_BLOCKED',
                message: 'Refused for age',
              });
            }
            // A request can send a name and a picture along with its code; the profile is where those live.
            return { data: { ...user, name: '', image: null } };
          },
        },
      },
      session: {
        create: {
          // Neither the address nor the browser is kept with the session (principle III).
          before: async (session) => ({ data: { ...session, ipAddress: '', userAgent: '' } }),
          after: async (session) => {
            await seen(session.userId);
          },
        },
        update: {
          after: async (session) => {
            await seen(session.userId);
          },
        },
      },
    },
    hooks: {
      before: createAuthMiddleware(async (context) => {
        if (context.path !== '/email-otp/send-verification-otp') return;
        const email: unknown = context.body?.email;
        // Only codes to sign in: there are no passwords, and addresses are not changed.
        if (typeof email !== 'string' || context.body?.type !== 'sign-in') {
          throw new APIError('BAD_REQUEST', { code: 'UNSUPPORTED', message: 'Unsupported' });
        }
        const wait = await takeMailSend(db, config.IDENTITY_HASH_KEY, email, clock);
        if (wait > 0) {
          throw new APIError(
            'TOO_MANY_REQUESTS',
            { code: 'TOO_MANY_CODES', message: 'Too many codes', retryAfter: wait },
            { 'retry-after': String(wait) },
          );
        }
      }),
    },
    plugins: [
      expo(),
      emailOTP({
        otpLength: 6,
        expiresIn: 600,
        allowedAttempts: 5,
        storeOTP: 'hashed',
        // By address of the connection; the limit by mail address is above.
        rateLimit: { window: 60, max: 20 },
        sendVerificationOTP: async ({ email, otp }) => {
          await mailer.sendCode(email, otp);
        },
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
