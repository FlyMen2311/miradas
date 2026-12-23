import type { Rule } from './measures';

export type Reason = Exclude<Rule, 'name'>;

/** `reporter` is null once their account is gone. */
export type OpenReport = { id: string; reporter: string | null; reason: Reason; createdAt: Date };

const HOUR = 3_600_000;
const URGENT_HOURS = 24;
const USUAL_HOURS = 72;
const COUNTED_DAYS = 30;
const PEOPLE_TO_HIDE = 3;

/**
 * Whether someone is out of sight until their open reports are read (FR-011): one for looking under 18, unless they have
 * proved their age, or three people in thirty days. Those whose account is gone count as one, so that nobody can hide
 * another by opening and closing accounts.
 */
export function hides(open: OpenReport[], provedAge: boolean, now: Date): Rule | null {
  if (!provedAge && open.some(({ reason }) => reason === 'underage')) return 'underage';
  const since = now.getTime() - COUNTED_DAYS * 24 * HOUR;
  const counted = open.filter(({ createdAt }) => createdAt.getTime() > since);
  if (new Set(counted.map(({ reporter }) => reporter)).size < PEOPLE_TO_HIDE) return null;
  return mostGiven(counted);
}

function mostGiven(reports: OpenReport[]): Rule {
  const times = new Map<Rule, number>();
  for (const { reason } of reports) times.set(reason, (times.get(reason) ?? 0) + 1);
  return [...times].sort(([, a], [, b]) => b - a)[0]?.[0] ?? 'other';
}

export type Case = { reports: OpenReport[]; hidden: boolean };

/** When someone's reports have to be read by (FR-004): the first of their limits. */
export function dueAt({ reports, hidden }: Case): Date {
  const limits = reports.map(({ reason, createdAt }) => {
    const urgent = hidden || reason === 'underage' || reason === 'harassment';
    return createdAt.getTime() + (urgent ? URGENT_HOURS : USUAL_HOURS) * HOUR;
  });
  return new Date(Math.min(...limits));
}

/** Those who look under 18 first, then harassment, then the oldest (story 1). */
export function byUrgency(a: Case, b: Case): number {
  return rank(a) - rank(b) || oldest(a) - oldest(b);
}

const rank = ({ reports }: Case) => {
  if (reports.some(({ reason }) => reason === 'underage')) return 0;
  return reports.some(({ reason }) => reason === 'harassment') ? 1 : 2;
};

const oldest = ({ reports }: Case) =>
  Math.min(...reports.map(({ createdAt }) => createdAt.getTime()));
