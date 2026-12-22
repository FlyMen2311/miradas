/** Being visible always ends by itself (FR-002). */
export const DURATIONS = [30, 60, 120] as const;
export type Minutes = (typeof DURATIONS)[number];

/** One phone's turn at being visible. The identifier is random, and a new turn replaces the one before. */
export type Visibility = { id: string; until: Date };

export type Position = {
  visibilityId: string;
  latitude: number;
  longitude: number;
  /** Metres. */
  accuracy: number;
  /** The phone's system says that an app made it up. */
  simulated: boolean;
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID.test(value);

export function parseStart(body: unknown): Minutes | null {
  const fields = only(body, ['minutes']);
  return DURATIONS.find((minutes) => minutes === fields?.minutes) ?? null;
}

export function parsePosition(body: unknown): Position | null {
  const fields = only(body, ['visibilityId', 'latitude', 'longitude', 'accuracy', 'simulated']);
  if (!fields) return null;
  const { visibilityId, latitude, longitude, accuracy, simulated } = fields;
  if (!isUuid(visibilityId)) return null;
  if (!within(latitude, -90, 90) || !within(longitude, -180, 180)) return null;
  if (!within(accuracy, 0, Number.MAX_VALUE) || typeof simulated !== 'boolean') return null;
  return { visibilityId, latitude, longitude, accuracy, simulated };
}

const within = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && value >= min && value <= max;

function only(body: unknown, names: string[]): Record<string, unknown> | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null;
  return Object.keys(body).every((name) => names.includes(name))
    ? (body as Record<string, unknown>)
    : null;
}
