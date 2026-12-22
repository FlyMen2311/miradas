import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { MAX_TEXT, MAX_TICKET, REASONS, type Reason } from '../domain/report';

@ApiSchema({ name: 'Block' })
export class BlockDto {
  @ApiProperty({ maxLength: MAX_TICKET })
  ticket!: string;
}

@ApiSchema({ name: 'Report' })
export class ReportDto {
  @ApiProperty({ maxLength: MAX_TICKET })
  ticket!: string;

  @ApiProperty({ enum: [...REASONS] })
  reason!: Reason;

  @ApiProperty({ required: false, maxLength: MAX_TEXT })
  text?: string;
}
