const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

const WARNING_DAYS = 30;
const INACTIVE_DAYS = 730;

const before = (now: Date, milliseconds: number) => new Date(now.getTime() - milliseconds);

/** The instants that decide, as of `now`, what has been kept long enough (FR-009, FR-014). */
export function limits(now: Date) {
  return {
    /** A sign-up never finished goes if it started before this: 7 days. */
    unfinishedSince: before(now, 7 * DAY),
    /** Whoever was last seen before this is warned: 30 days ahead of the two years. */
    warnSeenBefore: before(now, (INACTIVE_DAYS - WARNING_DAYS) * DAY),
    /** And goes if last seen before this... */
    removeSeenBefore: before(now, INACTIVE_DAYS * DAY),
    /** ...and warned before this. */
    removeWarnedBefore: before(now, WARNING_DAYS * DAY),
    /** An object noted later than this may be an upload still under way. */
    objectsNotedBefore: before(now, HOUR),
    /** The longest counter of the request limits lasts an hour. */
    countersBefore: before(now, DAY),
  };
}

/** The day a warning sent now gives as the last one. */
export const removalDate = (now: Date) => new Date(now.getTime() + WARNING_DAYS * DAY);
