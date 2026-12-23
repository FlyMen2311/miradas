import { expo } from '@better-auth/expo';
import { Logger } from '@nestjs/common';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { emailOTP } from 'better-auth/plugins';
import { and, eq } from 'drizzle-orm';
import type { Clock } from '../../clock';
import type { Config } from '../../config/env';
import type { Database } from '../../db/database';
import * as schema from '../../db/schema';
import { logUnexpected } from '../../unexpected-error';
import { type WhyBlocked, whyBlockedAccount, whyBlockedEmail } from './blocks';
import { giveBackMailSend, takeMailSend } from './mail-limit';
import type { Mailer } from './mailer';

export const AUTH = Symbol('Auth');
/** Every route of Better Auth, under the API's version (principle VI). */
export const AUTH_PATH = '/v1/auth';
/** Set by the server from the connection, replacing whatever the client sent: the key of the limits by address. */
export const CLIENT_IP_HEADER = 'x-client-ip';

/** The token of the phone's own Google or Apple dialog: its account, read before it is checked, only to refuse it. */
function claimedAccount(body: unknown): string | null {
  const token = (body as { idToken?: { token?: unknown } } | undefined)?.idToken?.token;
  if (typeof token !== 'string') return null;
  try {
    const claims = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString());
    return typeof claims.sub === 'string' ? claims.sub : null;
  } catch {
    return null;
  }
}

const blocked = (why: WhyBlocked) =>
  new APIError('FORBIDDEN', {
    code: why === 'underage' ? 'UNDERAGE_BLOCKED' : 'SUSPENDED',
    message: 'Refused',
  });

/** Tokens carry a name and a picture, and nothing is asked of Google or Apple later: none is kept (principle III). */
const NO_TOKENS = {
  idToken: null,
  accessToken: null,
  refreshToken: null,
  accessTokenExpiresAt: null,
  refreshTokenExpiresAt: null,
  scope: null,
};

const DAY = 24 * 60 * 60;
const log = new Logger('Auth');

export function createAuth(config: Config, db: Database, mailer: Mailer, clock: Clock) {
  const seen = (userId: string) =>
    db.update(schema.user).set({ lastSeenAt: clock() }).where(eq(schema.user.id, userId));
  const ownerOf = async (provider: string, id: string) => {
    const [owner] = await db
      .select({ email: schema.user.email, emailVerified: schema.user.emailVerified })
      .from(schema.account)
      .innerJoin(schema.user, eq(schema.user.id, schema.account.userId))
      .where(and(eq(schema.account.providerId, provider), eq(schema.account.accountId, id)));
    return owner;
  };
  /** Addresses whose code could not be sent: the library hides it, and the request has to say so. */
  const unsent = new Set<string>();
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
    socialProviders: {
      ...(config.GOOGLE_CLIENT_IDS ? { google: { clientId: config.GOOGLE_CLIENT_IDS } } : {}),
      ...(config.APPLE_BUNDLE_ID
        ? {
            apple: {
              clientId: config.APPLE_BUNDLE_ID,
              appBundleIdentifier: config.APPLE_BUNDLE_ID,
              // Apple may give the address only the first time: later it is the one the account already has.
              mapProfileToUser: async (profile: { sub: string; email?: string }) =>
                profile.email ? {} : ((await ownerOf('apple', profile.sub)) ?? {}),
            },
          }
        : {}),
    },
    // Thrown to auth.route.ts: the library would print the error whole, with the values of the query.
    onAPIError: { throw: true },
    rateLimit: { enabled: true, storage: 'database' },
    advanced: { ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] } },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            // Whoever was refused for their age, or suspended for good, does not get a new account for a year.
            const why = await whyBlockedEmail(db, config.IDENTITY_HASH_KEY, user.email, clock());
            if (why) throw blocked(why);
            // Otherwise someone could open an account at another's address and wait for its owner to use it.
            if (!user.emailVerified) {
              throw new APIError('FORBIDDEN', {
                code: 'EMAIL_NOT_VERIFIED',
                message: 'Address not verified',
              });
            }
            // A request can send a name and a picture along with its code; the profile is where those live.
            return { data: { ...user, name: '', image: null } };
          },
        },
      },
      account: {
        create: { before: async (account) => ({ data: { ...account, ...NO_TOKENS } }) },
        update: { before: async (account) => ({ data: { ...account, ...NO_TOKENS } }) },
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
        if (context.path === '/sign-in/social' || context.path === '/link-social') {
          const sub = claimedAccount(context.body);
          // Only with the token of the phone's own dialog: the way through a browser is not used (research D2).
          if (!sub)
            throw new APIError('BAD_REQUEST', { code: 'UNSUPPORTED', message: 'Unsupported' });
          const provider = String(context.body.provider);
          const key = config.IDENTITY_HASH_KEY;
          const why = await whyBlockedAccount(db, key, provider, sub, clock());
          if (why) throw blocked(why);
          return;
        }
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
      after: createAuthMiddleware(async (context) => {
        if (context.path !== '/email-otp/send-verification-otp') return;
        const email = String(context.body?.email).toLowerCase();
        if (!unsent.delete(email)) return;
        await giveBackMailSend(db, config.IDENTITY_HASH_KEY, email);
        throw new APIError('SERVICE_UNAVAILABLE', {
          code: 'MAIL_NOT_SENT',
          message: 'The code could not be sent',
        });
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
          await mailer.sendCode(email, otp).catch((error: unknown) => {
            logUnexpected(error);
            unsent.add(email.toLowerCase());
          });
        },
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
