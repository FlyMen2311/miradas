import { z } from 'zod';

/** Set but empty, as Compose leaves an unset variable, is the same as not set. */
const optional = z
  .string()
  .optional()
  .transform((value) => value || undefined);
const list = z.string().transform((value) => {
  const items = value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return items.length > 0 ? items : undefined;
});

const Env = z
  .object({
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    PORT: z.coerce.number().int().min(1).max(65_535),
    /** Where the process listens. Inside a container it is 0.0.0.0; on the host, only this machine by default. */
    HOST: z.union([z.ipv4(), z.ipv6()]).default('127.0.0.1'),
    /** Where clients reach the API; Better Auth builds its links and checks origins with it. */
    AUTH_URL: z.url({ protocol: /^https?$/ }),
    /** Signs sessions. */
    AUTH_SECRET: z.string().min(32),
    /**
     * Keys the fingerprints of those refused for their age and encrypts Apple's tokens: not the session secret, so that one can be rotated apart.
     */
    IDENTITY_HASH_KEY: z.string().min(32),
    /**
     * The addresses or ranges of the proxies in front of the API, separated by commas: only they are believed when they
     * say who is calling, which the limits by connection count by. Without them, whoever connects is who calls.
     */
    TRUSTED_PROXIES: list.optional(),
    /** Positions, for minutes and only in memory (spec 003). */
    VALKEY_URL: z.url({ protocol: /^rediss?$/ }),
    SMTP_URL: z.url({ protocol: /^smtps?$/ }),
    MAIL_FROM: z.string().min(3),
    S3_ENDPOINT: z.url({ protocol: /^https?$/ }),
    S3_ACCESS_KEY: z.string().min(1),
    S3_SECRET_KEY: z.string().min(1),
    S3_BUCKET: z.string().min(3),
    S3_REGION: z.string().min(1).default('us-east-1'),
    /** Where `scripts/fetch-models.mts` left the models that check the photos. */
    MODELS_DIR: z.string().min(1).default('models'),
    /** The clients whose Google tokens are taken, separated by commas. Without them, no sign-in with Google. */
    GOOGLE_CLIENT_IDS: list.optional(),
    /** Sign in with Apple: the app's identifier, and the key that lets the server give its permission back. */
    APPLE_BUNDLE_ID: optional,
    APPLE_TEAM_ID: optional,
    APPLE_KEY_ID: optional,
    /** The .p8 file's text; its line breaks may be written as \\n. */
    APPLE_PRIVATE_KEY: optional.transform((key) => key?.replaceAll('\\n', '\n')),
  })
  .refine(
    (env) => {
      const given = [
        env.APPLE_BUNDLE_ID,
        env.APPLE_TEAM_ID,
        env.APPLE_KEY_ID,
        env.APPLE_PRIVATE_KEY,
      ].filter(Boolean).length;
      return given === 0 || given === 4;
    },
    { path: ['APPLE_*'], message: 'give the four of them or none' },
  )
  .refine((env) => env.AUTH_SECRET !== env.IDENTITY_HASH_KEY, {
    path: ['IDENTITY_HASH_KEY'],
    message: 'must differ from AUTH_SECRET',
  });

export type Config = z.infer<typeof Env>;

export const CONFIG = Symbol('Config');

/** The API does not start with a missing or wrong variable; the message names them without their values. */
export function loadConfig(source: Record<string, string | undefined> = process.env): Config {
  const parsed = Env.safeParse(source);
  if (parsed.success) return parsed.data;
  const problems = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  throw new Error(`Invalid configuration:\n  ${problems.join('\n  ')}`);
}
