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

@ApiSchema({ name: 'NearbyPerson' })
export class NearbyPersonDto extends PersonDto {
  @ApiProperty()
  looked!: boolean;

  @ApiProperty()
  marked!: boolean;
}

@ApiSchema({ name: 'Nearby' })
export class NearbyDto {
  @ApiProperty({ type: [NearbyPersonDto], maxItems: 20 })
  people!: NearbyPersonDto[];

  @ApiProperty({ required: false, format: 'uuid' })
  next?: string;
}
