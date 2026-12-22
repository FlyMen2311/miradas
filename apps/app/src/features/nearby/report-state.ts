import type { Report } from '@miradas/api-client';

export const REASONS = ['underage', 'impersonation', 'harassment', 'photo', 'other'] as const;
export type Reason = (typeof REASONS)[number];
export const MAX_TEXT = 500;

export function reportOf(ticket: string, reason: Reason | undefined, typed: string): Report | null {
  if (!reason) return null;
  const text = typed.trim();
  return { ticket, reason, ...(text ? { text } : {}) };
}

/** `gone`: the card was too old for the server; trying again would give the same. */
export type Outcome = 'done' | 'gone' | 'failed';

export function outcome(status: number | undefined): Outcome {
  if (status === 204) return 'done';
  return status === 404 ? 'gone' : 'failed';
}
