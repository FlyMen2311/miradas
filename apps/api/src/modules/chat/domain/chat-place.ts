import { isUuid } from '../../encounters/domain/visibility';

/** A chat's place in the list: the latest first, and those with no messages at the end. */
export type Place = { id: string; lastAt?: Date };

export const placeOf = ({ id, lastAt }: Place): string => `${lastAt?.toISOString() ?? ''}~${id}`;

export function readPlace(place: string): Place | null {
  const [last, id, ...more] = place.split('~');
  if (more.length > 0 || !isUuid(id)) return null;
  if (last === '') return { id };
  const lastAt = new Date(last ?? '');
  if (Number.isNaN(lastAt.getTime()) || lastAt.toISOString() !== last) return null;
  return { id, lastAt };
}
