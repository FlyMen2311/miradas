import { ApiProperty, ApiPropertyOptional, ApiSchema } from '@nestjs/swagger';
import type { AppealState } from '../domain/appeal';
import { MEASURES, type MeasureKind, RULES, type Rule } from '../domain/measures';

@ApiSchema({ name: 'AgeCheck' })
export class AgeCheckDto {
  @ApiProperty({ enum: ['asked', 'sent'] })
  state!: 'asked' | 'sent';

  @ApiProperty({ format: 'date-time' })
  expiresAt!: Date;
}

@ApiSchema({ name: 'Measure' })
export class MeasureDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: MEASURES })
  kind!: MeasureKind;

  @ApiProperty({ enum: RULES })
  rule!: Rule;

  @ApiProperty()
  note!: string;

  @ApiProperty()
  automatic!: boolean;

  @ApiProperty({ format: 'date-time' })
  createdAt!: Date;

  @ApiProperty()
  seen!: boolean;

  @ApiProperty({ enum: ['possible', 'waiting', 'accepted', 'rejected', 'too_late'] })
  appeal!: AppealState;

  @ApiPropertyOptional()
  answer?: string;
}

@ApiSchema({ name: 'ReportAnswers' })
export class ReportAnswersDto {
  @ApiProperty({ type: 'integer' })
  acted!: number;

  @ApiProperty({ type: 'integer' })
  dismissed!: number;
}

@ApiSchema({ name: 'Standing' })
export class StandingDto {
  @ApiProperty({ enum: ['good', 'hidden', 'suspended'] })
  state!: 'good' | 'hidden' | 'suspended';

  @ApiPropertyOptional({ enum: RULES })
  rule?: Rule;

  @ApiPropertyOptional({ format: 'date-time' })
  until?: Date;

  @ApiPropertyOptional({ type: AgeCheckDto })
  ageCheck?: AgeCheckDto;

  @ApiProperty({ type: [MeasureDto] })
  measures!: MeasureDto[];

  @ApiProperty({ type: ReportAnswersDto })
  reportAnswers!: ReportAnswersDto;

  @ApiProperty({ type: 'integer' })
  rulesVersion!: number;

  @ApiProperty()
  rulesAccepted!: boolean;

  @ApiProperty()
  moderates!: boolean;
}

@ApiSchema({ name: 'ModerationCode' })
export class ModerationCodeDto {
  @ApiProperty()
  code!: string;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: Date;
}

@ApiSchema({ name: 'Appeal' })
export class AppealDto {
  @ApiProperty({ minLength: 1, maxLength: 1000 })
  text!: string;
}

@ApiSchema({ name: 'AcceptRules' })
export class AcceptRulesDto {
  @ApiProperty({ type: 'integer' })
  version!: number;
}
