import { z } from 'zod';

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
    /** Keys the fingerprints of those refused for their age: not the session secret, so it can be rotated apart. */
    IDENTITY_HASH_KEY: z.string().min(32),
    SMTP_URL: z.url({ protocol: /^smtps?$/ }),
    MAIL_FROM: z.string().min(3),
    S3_ENDPOINT: z.url({ protocol: /^https?$/ }),
    S3_ACCESS_KEY: z.string().min(1),
    S3_SECRET_KEY: z.string().min(1),
    S3_BUCKET: z.string().min(3),
    S3_REGION: z.string().min(1).default('us-east-1'),
  })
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
