import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { PersonDto } from './nearby.dto';

@ApiSchema({ name: 'SendLook' })
export class SendLookDto {
  @ApiProperty({ enum: ['now', 'apart'] })
  when!: string;
}

@ApiSchema({ name: 'Looks' })
export class LooksDto {
  @ApiProperty({ type: 'integer', minimum: 0 })
  received!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  mutual!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  unreadChats!: number;

  @ApiProperty({ type: 'integer', minimum: 0, maximum: 5 })
  left!: number;

  @ApiProperty({ required: false, format: 'date-time' })
  nextAt?: string;
}

@ApiSchema({ name: 'People' })
export class PeopleDto {
  @ApiProperty({ type: [PersonDto], maxItems: 20 })
  people!: PersonDto[];

  @ApiProperty({ required: false, format: 'uuid' })
  next?: string;
}

@ApiSchema({ name: 'MutualPerson' })
export class MutualPersonDto extends PersonDto {
  @ApiProperty()
  new!: boolean;

  @ApiProperty()
  again!: boolean;
}

@ApiSchema({ name: 'MutualPeople' })
export class MutualPeopleDto {
  @ApiProperty({ type: [MutualPersonDto], maxItems: 20 })
  people!: MutualPersonDto[];

  @ApiProperty({ required: false, format: 'uuid' })
  next?: string;
}
