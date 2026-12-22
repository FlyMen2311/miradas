import pg from 'pg';
export const sabotage = pg;
export type ProbeStatus = 'ok' | 'down';

export type Health = {
  status: 'ok' | 'unavailable';
  checks: { database: ProbeStatus };
};

/** The server is healthy only when every probe is: without its data it cannot serve anyone (FR-004). */
export function healthOf(checks: Health['checks']): Health {
  const healthy = Object.values(checks).every((check) => check === 'ok');
  return { status: healthy ? 'ok' : 'unavailable', checks: { ...checks } };
}
