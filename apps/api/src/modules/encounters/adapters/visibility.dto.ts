import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { DURATIONS, type Minutes } from '../domain/visibility';

@ApiSchema({ name: 'Visibility' })
export class VisibilityDto {
  @ApiProperty()
  visible!: boolean;

  @ApiProperty({ required: false, format: 'uuid' })
  id?: string;

  @ApiProperty({ required: false, type: 'string', format: 'date-time' })
  until?: string;
}

@ApiSchema({ name: 'StartVisibility' })
export class StartVisibilityDto {
  @ApiProperty({ type: 'integer', enum: [...DURATIONS] })
  minutes!: Minutes;
}

@ApiSchema({ name: 'Position' })
export class PositionDto {
  @ApiProperty({ format: 'uuid' })
  visibilityId!: string;

  @ApiProperty({ minimum: -90, maximum: 90 })
  latitude!: number;

  @ApiProperty({ minimum: -180, maximum: 180 })
  longitude!: number;

  @ApiProperty({ minimum: 0 })
  accuracy!: number;

  @ApiProperty()
  simulated!: boolean;
}
