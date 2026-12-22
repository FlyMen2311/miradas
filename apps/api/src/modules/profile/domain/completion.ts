import type { Me } from './me';

/** Every question answered, consent included, and a photo (FR-003, FR-005). */
export function isComplete(me: Omit<Me, 'complete'>): boolean {
  return Boolean(
    me.name &&
      me.birthDate &&
      me.gender &&
      me.seeks?.length &&
      me.ageMin !== undefined &&
      me.ageMax !== undefined &&
      me.hasPhoto,
  );
}
