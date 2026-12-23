import type { PhotoProblem } from '../../moderation/domain/photo-verdict';

export const GENDERS = ['woman', 'man', 'non_binary'] as const;
export type Gender = (typeof GENDERS)[number];

/** What a person is told about their own account. */
export type Me = {
  complete: boolean;
  name?: string;
  birthDate?: string;
  gender?: Gender;
  seeks?: Gender[];
  ageMin?: number;
  ageMax?: number;
  secondChance: boolean;
  /** Published, or sent and not rejected. */
  hasPhoto: boolean;
  /** One nobody else sees yet, and why not if it was not published. */
  newPhoto?: { state: 'checking' | 'review' | 'rejected'; reason?: PhotoProblem };
};
