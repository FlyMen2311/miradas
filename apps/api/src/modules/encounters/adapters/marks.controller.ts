import {
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ErrorDto } from '../../../error.dto';
import { SessionGuard, UserId } from '../../identity/session.guard';
import { InGoodStanding, WithRules } from '../../identity/standing';
import { Marks } from '../application/marks';
import { isUuid } from '../domain/visibility';
import { Id, notFound } from './card.http';
import { MarksDto } from './marks.dto';

/** Secret marks (specs/006-segunda-oportunidad/contracts/marks.openapi.yaml). */
@Controller()
@UseGuards(SessionGuard)
@ApiResponse({ status: 401, type: ErrorDto })
export class MarksController {
  constructor(private readonly marks: Marks) {}

  @InGoodStanding()
  @Put('nearby/:id/mark')
  @HttpCode(204)
  @WithRules()
  @ApiOperation({ operationId: 'markPerson' })
  @Id()
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 404, type: ErrorDto })
  @ApiResponse({ status: 409, type: ErrorDto })
  async mark(@UserId() userId: string, @Param('id') id: string): Promise<void> {
    const result = isUuid(id) ? await this.marks.mark(userId, id) : 'gone';
    if (result === 'gone') throw notFound();
    if (result === 'off') throw new ConflictException({ code: 'SECOND_CHANCE_OFF' });
    if (result === 'too many') throw new ConflictException({ code: 'TOO_MANY_MARKS' });
  }

  @Delete('nearby/:id/mark')
  @HttpCode(204)
  @ApiOperation({ operationId: 'unmarkPerson' })
  @Id()
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 404, type: ErrorDto })
  async unmark(@UserId() userId: string, @Param('id') id: string): Promise<void> {
    if (!isUuid(id) || !(await this.marks.unmark(userId, id))) throw notFound();
  }

  @Get('marks')
  @ApiOperation({ operationId: 'getMarks' })
  @ApiResponse({ status: 200, type: MarksDto })
  async list(@UserId() userId: string): Promise<MarksDto> {
    return { marks: await this.marks.list(userId) };
  }

  @Delete('marks/:id')
  @HttpCode(204)
  @ApiOperation({ operationId: 'removeMark' })
  @Id()
  @ApiResponse({ status: 204 })
  async remove(@UserId() userId: string, @Param('id') id: string): Promise<void> {
    if (isUuid(id)) await this.marks.remove(userId, id);
  }
}
