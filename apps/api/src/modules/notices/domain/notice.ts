export type Kind = 'look' | 'mutual' | 'again' | 'message' | 'coincidence' | 'account';

/** Something to tell someone. `about` is the look, the pair or the coincidence; empty for the account. */
export type Notice = { person: string; kind: Kind; about: string; expiresAt: Date; tries: number };

export type Settings = { looks: boolean; messages: boolean; coincidences: boolean };

/** Also the notification channels of Android, and what waits for a phone that is off: the last one of each. */
export type Channel = keyof Settings | 'account';

const CHANNEL: Record<Kind, Channel> = {
  look: 'looks',
  mutual: 'looks',
  again: 'looks',
  message: 'messages',
  coincidence: 'coincidences',
  account: 'account',
};

/** All that is ever said: that there is something, never whose (spec 008, FR-002). */
const TEXT: Record<Kind, string> = {
  look: 'Alguien te ha mirado',
  mutual: 'Os habéis mirado',
  again: 'Os habéis vuelto a cruzar',
  message: 'Tienes un mensaje nuevo',
  coincidence: 'Has coincidido con alguien',
  account: 'Hay novedades sobre tu cuenta',
};

export const channelOf = (kind: Kind): Channel => CHANNEL[kind];

/** What concerns one's own account cannot be turned off. */
export function wants(settings: Settings, kind: Kind): boolean {
  const channel = channelOf(kind);
  return channel === 'account' || settings[channel];
}

export type Push = {
  text: string;
  channel: Channel;
  /** The new one takes the place of the one before with the same tag (FR-008). */
  tag: string;
  /** For the app to open what it announces: an identifier that means nothing outside our server. */
  data: { kind: Kind; chat?: string };
  expiresAt: Date;
};

export function pushOf({
  kind,
  about,
  expiresAt,
}: Pick<Notice, 'kind' | 'about' | 'expiresAt'>): Push {
  const chat = kind === 'message' || kind === 'mutual' || kind === 'again' ? about : undefined;
  return {
    text: TEXT[kind],
    channel: channelOf(kind),
    tag: kind === 'message' ? `message:${about}` : kind,
    data: { kind, ...(chat ? { chat } : {}) },
    expiresAt,
  };
}

const MINUTE = 60_000;
const LONGEST = 30 * MINUTE;

/** Longer after each failure of Google or Apple. */
export function nextTry(tries: number, now: Date): Date {
  return new Date(now.getTime() + Math.min(2 ** tries * 5_000, LONGEST));
}

export const PLATFORMS = ['android', 'ios'] as const;
export type Phone = { platform: (typeof PLATFORMS)[number]; token: string };

/** Null unless the body is exactly that. */
export function parsePhone(body: unknown): Phone | null {
  if (typeof body !== 'object' || body === null || Object.keys(body).length !== 2) return null;
  const { platform, token } = body as Record<string, unknown>;
  const known = PLATFORMS.find((name) => name === platform);
  if (!known || typeof token !== 'string') return null;
  // Apple's goes in an address: only what theirs and Google's are made of.
  return /^[\w:.-]{1,4096}$/.test(token) ? { platform: known, token } : null;
}

export function parseSettings(body: unknown): Settings | null {
  if (typeof body !== 'object' || body === null || Object.keys(body).length !== 3) return null;
  const { looks, messages, coincidences } = body as Record<string, unknown>;
  if (
    typeof looks !== 'boolean' ||
    typeof messages !== 'boolean' ||
    typeof coincidences !== 'boolean'
  ) {
    return null;
  }
  return { looks, messages, coincidences };
}
