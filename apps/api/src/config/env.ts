import { z } from 'zod';

const Env = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  PORT: z.coerce.number().int().min(1).max(65_535),
  /** Where the process listens. Inside a container it is 0.0.0.0; on the host, only this machine by default. */
  HOST: z.union([z.ipv4(), z.ipv6()]).default('127.0.0.1'),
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
