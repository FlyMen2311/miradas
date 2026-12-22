export type Access = 'ready' | 'ask' | 'denied' | 'approximate' | 'off';

type Permission = {
  granted: boolean;
  canAskAgain: boolean;
  android?: { accuracy: string };
  ios?: { accuracy: string };
};

/** Whether the phone can be followed precisely, and if not, what the person can do about it. */
export function judgeAccess(
  { granted, canAskAgain, android, ios }: Permission,
  on: boolean,
): Access {
  if (!granted) return canAskAgain ? 'ask' : 'denied';
  if (!on) return 'off';
  return android?.accuracy === 'fine' || ios?.accuracy === 'full' ? 'ready' : 'approximate';
}
