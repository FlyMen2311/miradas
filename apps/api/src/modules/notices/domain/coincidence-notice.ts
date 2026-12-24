const MINUTE = 60_000;

export const COINCIDENCE = {
  /** How long they have to be apart: the notice must not point at whoever is beside (FR-003). */
  apartMs: 15 * MINUTE,
  /** Between one and the next, however many people are met. */
  betweenMs: 60 * MINUTE,
} as const;
