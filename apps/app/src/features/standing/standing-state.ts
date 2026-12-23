// What moderation has to tell the person who opens the app (spec 007, stories 2, 4, 5 and 6), one thing at a time.
import type { Measure, Standing } from '@miradas/api-client';

export type Notice =
  | { kind: 'suspended'; measure?: Measure }
  | { kind: 'rules'; version: number }
  | { kind: 'age'; until: string }
  | { kind: 'hidden'; sent: boolean }
  | { kind: 'measure'; measure: Measure }
  | { kind: 'answers'; acted: number; dismissed: number };

/** Those that can be read and left for later, until the app is opened again. */
export type Later = 'age' | 'hidden';

const SUSPENSIONS: Measure['kind'][] = ['week', 'forever'];

/**
 * From what closes the app to what is only read. `later` are the notices already read since the app was opened: being
 * out of sight does not stop someone from reading their chats or changing their profile (FR-009).
 */
export function noticeOf(standing: Standing, later: ReadonlySet<Later>): Notice | null {
  const { state, ageCheck, measures, reportAnswers } = standing;
  if (state === 'suspended') {
    // The newest is the one in force: they come in that order.
    const measure = measures.find(({ kind }) => SUSPENSIONS.includes(kind));
    return { kind: 'suspended', ...(measure ? { measure } : {}) };
  }
  if (!standing.rulesAccepted) return { kind: 'rules', version: standing.rulesVersion };
  if (state === 'hidden') {
    const asked = ageCheck?.state === 'asked';
    if (asked && !later.has('age')) return { kind: 'age', until: ageCheck.expiresAt };
    if (!asked && !later.has('hidden')) return { kind: 'hidden', sent: ageCheck?.state === 'sent' };
  }
  // Being asked for one's age has its own screen; its measure only counts once it has been answered to.
  const unread = measures.find(
    ({ kind, seen, appeal }) => !seen && (kind !== 'age_check' || isAnswered(appeal)),
  );
  if (unread) return { kind: 'measure', measure: unread };
  const { acted, dismissed } = reportAnswers;
  return acted + dismissed > 0 ? { kind: 'answers', acted, dismissed } : null;
}

const isAnswered = (appeal: Measure['appeal']) => appeal === 'accepted' || appeal === 'rejected';

export const MAX_APPEAL = 1000;

/** The text of an appeal as it is sent, or null while there is nothing to send. */
export function appealOf(typed: string): string | null {
  const text = typed.trim();
  return text.length > 0 && text.length <= MAX_APPEAL ? text : null;
}

/** What is left of a code, as «1:05». */
export function countdown(expiresAt: string, now: number): string | null {
  const seconds = Math.ceil((Date.parse(expiresAt) - now) / 1000);
  if (seconds <= 0) return null;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
