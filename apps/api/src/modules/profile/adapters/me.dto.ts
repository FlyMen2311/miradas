import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import type { PhotoProblem } from '../../moderation/domain/photo-verdict';
import { GENDERS, type Gender, type Me } from '../domain/me';

const gender = { type: 'string', enum: [...GENDERS] as string[] };

@ApiSchema({ name: 'PhotoStatus' })
export class PhotoStatusDto {
  @ApiProperty({ enum: ['checking', 'review', 'rejected'] })
  state!: 'checking' | 'review' | 'rejected';

  @ApiProperty({ enum: ['nudity', 'violence', 'no_face'], required: false })
  reason?: PhotoProblem;
}

@ApiSchema({ name: 'Me' })
export class MeDto implements Me {
  @ApiProperty()
  complete!: boolean;

  @ApiProperty({ required: false })
  name?: string;

  @ApiProperty({ required: false, format: 'date' })
  birthDate?: string;

  @ApiProperty({ enum: [...GENDERS], required: false })
  gender?: Gender;

  @ApiProperty({ type: 'array', items: { ...gender }, required: false })
  seeks?: Gender[];

  @ApiProperty({ type: 'integer', required: false })
  ageMin?: number;

  @ApiProperty({ type: 'integer', required: false })
  ageMax?: number;

  @ApiProperty()
  secondChance!: boolean;

  @ApiProperty()
  hasPhoto!: boolean;

  @ApiProperty({ type: PhotoStatusDto, required: false })
  newPhoto?: PhotoStatusDto;
}

@ApiSchema({ name: 'Error' })

@ApiSchema({ name: 'BirthDate' })
export class BirthDateDto {
  @ApiProperty({ format: 'date' })
  birthDate!: string;
}

@ApiSchema({ name: 'ProfilePatch' })
export class ProfilePatchDto {
  @ApiProperty({ required: false, minLength: 1, maxLength: 30 })
  name?: string;

  @ApiProperty({ enum: [...GENDERS], required: false })
  gender?: Gender;

  @ApiProperty({ required: false })
  secondChance?: boolean;
}

@ApiSchema({ name: 'Seeks' })
export class SeeksDto {
  @ApiProperty({ type: 'array', items: { ...gender } })
  seeks!: Gender[];

  @ApiProperty()
  consentVersion!: string;
}

@ApiSchema({ name: 'AgeRange' })
export class AgeRangeDto {
  @ApiProperty({ type: 'integer', minimum: 18, maximum: 99 })
  min!: number;

  @ApiProperty({ type: 'integer', minimum: 18, maximum: 99 })
  max!: number;
}
