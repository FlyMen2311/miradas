import { ApiProperty, ApiSchema } from '@nestjs/swagger';

@ApiSchema({ name: 'Person' })
export class PersonDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  ticket!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: 'integer', minimum: 18 })
  age!: number;
}

@ApiSchema({ name: 'Nearby' })
export class NearbyDto {
  @ApiProperty({ type: [PersonDto], maxItems: 20 })
  people!: PersonDto[];

  @ApiProperty({ required: false, format: 'uuid' })
  next?: string;
}
