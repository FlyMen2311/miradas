import type { Restriction } from '../domain/measures';

export const RESTRICTED = Symbol('Restricted');

export interface Restricted {
  /** Those of the last minute: more than once each, so that a failure in one round is made up for in the next. */
  recent(): Promise<{ person: string; kind: Restriction['kind'] }[]>;
}
