import { ApiProperty, ApiSchema } from '@nestjs/swagger';

@ApiSchema({ name: 'Mark' })
export class MarkDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  ticket!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: Date;
}

@ApiSchema({ name: 'Marks' })
export class MarksDto {
  @ApiProperty({ type: [MarkDto], maxItems: 20 })
  marks!: MarkDto[];
}
