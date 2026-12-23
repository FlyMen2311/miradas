export type Message = {
  id: string;
  number: number;
  mine: boolean;
  text: string;
  sentAt: Date;
  /** Only in what one receives: worked out when it is delivered and kept nowhere (spec 007, FR-014). */
  covered?: true;
};

const LONGEST = 1000;
const MINUTE = 60_000;
/** Between all the chats of one person. */
export const PER_MINUTE = 30;
const UNANSWERED = 10;

/** The text of a message as it is kept, or null if it cannot be one. */
export function parseText(body: unknown): string | null {
  if (body === null || typeof body !== 'object' || Object.keys(body).join() !== 'text') return null;
  const { text } = body as { text: unknown };
  if (typeof text !== 'string' || !text.isWellFormed()) return null;
  const trimmed = text.replace(/\r\n?/g, '\n').trim();
  // Control characters are never written by a person; those that cannot be seen are not a message on their own.
  if (/[^\P{Cc}\n]/u.test(trimmed) || !/[^\p{Cf}\s]/u.test(trimmed)) return null;
  return [...trimmed].length <= LONGEST ? trimmed : null;
}

/** 0 if one more can be sent now. */
export function secondsToWait(sent: Date[], now: Date): number {
  const recent = sent.map((at) => at.getTime() + MINUTE - now.getTime()).filter((left) => left > 0);
  if (recent.length < PER_MINUTE) return 0;
  const [free = 0] = recent.sort((a, b) => b - a).slice(PER_MINUTE - 1);
  return Math.ceil(free / 1000);
}

/** Nobody insists to who has never answered (FR-013). */
export const mustWaitForAnswer = ({ mine, theirs }: { mine: number; theirs: number }) =>
  theirs === 0 && mine >= UNANSWERED;
