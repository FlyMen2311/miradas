import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  NotFoundException,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ErrorDto } from '../../../error.dto';
import { SessionGuard, UserId } from '../../identity/session.guard';
import { KeepAway, type KeepAwayResult } from '../application/keep-away';
import { BlockDto, ReportDto } from './safety.dto';

/** Blocking and reporting (specs/003-visibilidad-cercania/contracts/nearby.openapi.yaml). */
@Controller()
@UseGuards(SessionGuard)
@ApiResponse({ status: 400, type: ErrorDto })
@ApiResponse({ status: 401, type: ErrorDto })
@ApiResponse({ status: 404, type: ErrorDto })
export class SafetyController {
  constructor(private readonly keepAway: KeepAway) {}

  @Post('blocks')
  @HttpCode(204)
  @ApiOperation({ operationId: 'block' })
  @ApiBody({ type: BlockDto })
  @ApiResponse({ status: 204 })
  async block(@UserId() userId: string, @Body() body: unknown): Promise<void> {
    done(await this.keepAway.block(userId, body), 'INVALID_BLOCK');
  }

  @Post('reports')
  @HttpCode(204)
  @ApiOperation({ operationId: 'report' })
  @ApiBody({ type: ReportDto })
  @ApiResponse({ status: 204 })
  async report(@UserId() userId: string, @Body() body: unknown): Promise<void> {
    done(await this.keepAway.report(userId, body), 'INVALID_REPORT');
  }
}

function done(result: KeepAwayResult, invalid: string): void {
  if (result === 'INVALID') throw new BadRequestException({ code: invalid });
  if (result === 'NOT_FOUND') throw new NotFoundException({ code: 'NOT_FOUND' });
}
