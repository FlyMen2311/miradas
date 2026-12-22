import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { GENDERS, type Gender, type Me } from '../domain/me';

const gender = { type: 'string', enum: [...GENDERS] as string[] };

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
}

@ApiSchema({ name: 'Error' })
export class ErrorDto {
  @ApiProperty()
  code!: string;
}

@ApiSchema({ name: 'BirthDate' })
export class BirthDateDto {
  @ApiProperty({ format: 'date' })
  birthDate!: string;
}
