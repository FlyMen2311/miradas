import type { Looks } from '@miradas/api-client';
import { Latest } from '../api/latest';

/** What the menu shows and how many looks are left. */
export class LooksCounts extends Latest<Looks> {}

export const totalNew = (counts: Looks | undefined) =>
  counts ? counts.received + counts.mutual + counts.unreadChats : 0;

export type Sent = 'sent' | 'none left' | 'gone' | 'failed';

export function sentAs(status: number | undefined): Sent {
  if (status === 204) return 'sent';
  if (status === 429) return 'none left';
  return status === 404 ? 'gone' : 'failed';
}
