export const REASONS = ['underage', 'impersonation', 'harassment', 'photo', 'other'] as const;
export type Reason = (typeof REASONS)[number];
export type Report = { ticket: string; reason: Reason; text?: string };

export const MAX_TEXT = 500;
export const MAX_TICKET = 500;

export function parseReport(body: unknown): Report | null {
  if (typeof body !== 'object' || body === null) return null;
  const { ticket, reason, text, ...rest } = body as Record<string, unknown>;
  const known = REASONS.find((one) => one === reason);
  if (!isTicket(ticket) || !known || Object.keys(rest).length > 0) return null;
  if (text === undefined) return { ticket, reason: known };
  // PostgreSQL cannot keep a nul character.
  if (typeof text !== 'string' || text.length > MAX_TEXT || text.includes('\0')) return null;
  const trimmed = text.trim();
  return { ticket, reason: known, ...(trimmed ? { text: trimmed } : {}) };
}

export function parseBlock(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const { ticket, ...rest } = body as Record<string, unknown>;
  return isTicket(ticket) && Object.keys(rest).length === 0 ? ticket : null;
}

const isTicket = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= MAX_TICKET;
