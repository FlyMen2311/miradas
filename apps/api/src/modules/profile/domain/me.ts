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
  hasPhoto: boolean;
};
