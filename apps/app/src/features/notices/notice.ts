import type { Href } from 'expo-router';

export type Channel = 'looks' | 'messages' | 'coincidences' | 'account';
export const CHANNELS: Channel[] = ['looks', 'messages', 'coincidences', 'account'];

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The screen of what a notice announces (FR-009). Its data came from outside: anything else opens nothing. */
export function opens(data: unknown): Href | null {
  if (typeof data !== 'object' || data === null) return null;
  const { kind, chat } = data as { kind?: unknown; chat?: unknown };
  switch (kind) {
    // «Os habéis mirado» opens by itself over «Miradas».
    case 'look':
    case 'mutual':
    case 'again':
      return '/miradas';
    case 'message':
      return typeof chat === 'string' && UUID.test(chat)
        ? { pathname: '/miradas/[id]', params: { id: chat, from: 'notice' } }
        : '/miradas';
    case 'coincidence':
      return '/cerca';
    case 'account':
      return '/perfil';
    default:
      return null;
  }
}

/** Which one the server asks to take away, because it has been seen on another phone (research D7). */
export function withdrawn(data: unknown): string | null {
  const tag = (data as { withdraw?: unknown } | null | undefined)?.withdraw;
  return typeof tag === 'string' && tag ? tag : null;
}

/**
 * Whether what the phone shows with that identifier is the one of that tag. On iPhone the identifier is the tag; on
 * Android the system shows it, and the library makes up an address with the tag in it.
 */
export function isTagged(identifier: string, tag: string): boolean {
  if (identifier === tag) return true;
  const query = identifier.startsWith('expo-notifications://')
    ? identifier.split('?')[1]
    : undefined;
  return (query ?? '').split('&').some((part) => part === `tag=${encodeURIComponent(tag)}`);
}

export type Permission = 'allowed' | 'ask' | 'blocked';

/** The question of our own goes first and only once; afterwards, from the profile (FR-010). */
export const shouldExplain = (permission: Permission, asked: boolean) =>
  permission === 'ask' && !asked;
