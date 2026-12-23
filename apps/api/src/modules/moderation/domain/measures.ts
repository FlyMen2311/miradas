export const RULES = ['underage', 'impersonation', 'harassment', 'photo', 'name', 'other'] as const;
export type Rule = (typeof RULES)[number];

/** What a report can end in, besides being dismissed (FR-005). */
export const MEASURES = [
  'photo_removed',
  'name_removed',
  'warning',
  'week',
  'forever',
  'age_check',
] as const;
export type MeasureKind = (typeof MEASURES)[number];

export type Restriction = { kind: 'hidden' | 'suspended'; until: Date | null; why: Rule };

const DAY = 86_400_000;
const WEEK_DAYS = 7;
const AGE_CHECK_DAYS = 14;
const APPEAL_MONTHS = 6;

const later = (from: Date, days: number) => new Date(from.getTime() + days * DAY);

/** What a measure does to someone who has `now` one restriction or none. A lesser one never shortens a greater one. */
export function restrictionAfter(
  measure: MeasureKind,
  rule: Rule,
  current: Restriction | null,
  now: Date,
): Restriction | null {
  const standing = current && isLive(current, now) ? current : null;
  const suspended = standing?.kind === 'suspended' ? standing : null;
  switch (measure) {
    case 'forever':
      return { kind: 'suspended', until: null, why: rule };
    case 'week': {
      const until = later(now, WEEK_DAYS);
      if (suspended && (!suspended.until || suspended.until > until)) return suspended;
      return { kind: 'suspended', until, why: rule };
    }
    case 'age_check':
      return suspended ?? { kind: 'hidden', until: null, why: 'underage' };
    default:
      // Decided: being out of sight was only until then.
      return suspended;
  }
}

/** What is left of the suspensions someone has, once those that were annulled are out: the one that ends last. */
export function suspensionFrom(
  measures: { kind: MeasureKind; rule: Rule; createdAt: Date }[],
  now: Date,
): Restriction | null {
  return [...measures]
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .reduce<Restriction | null>((standing, { kind, rule, createdAt }) => {
      if (kind !== 'week' && kind !== 'forever') return standing;
      const next = restrictionAfter(kind, rule, standing, createdAt);
      return next && isLive(next, now) ? next : null;
    }, null);
}

export const isLive = ({ until }: Restriction, now: Date) => until === null || until > now;

export const ageCheckEnds = (now: Date) => later(now, AGE_CHECK_DAYS);

/** Until when a measure can be appealed (FR-015): the same day, six months later, or the last one of that month. */
export function appealEnds(decidedAt: Date): Date {
  const end = new Date(decidedAt);
  const day = end.getUTCDate();
  end.setUTCMonth(end.getUTCMonth() + APPEAL_MONTHS);
  if (end.getUTCDate() !== day) end.setUTCDate(0);
  return end;
}

/** A year, except being suspended for good, which has no end while the account exists (data-model.md). */
export function measureExpires(kind: MeasureKind, accountExists: boolean, now: Date): Date | null {
  if (kind === 'forever' && accountExists) return null;
  const end = new Date(now);
  end.setUTCFullYear(end.getUTCFullYear() + 1);
  return end;
}

/** With the account gone there is no photo, name or person left to act on: only the way back. */
export const isPossible = (kind: MeasureKind, accountExists: boolean, provedAge: boolean) =>
  accountExists ? !(kind === 'age_check' && provedAge) : kind === 'forever';

/**
 * What is told to whoever is reported to the authorities. Says no more: warning them could spoil the investigation.
 */
export const NO_REASON = 'Has incumplido las normas de Miradas.';
