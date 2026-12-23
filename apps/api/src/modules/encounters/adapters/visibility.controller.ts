import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpException,
  Post,
  Put,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ErrorDto } from '../../../error.dto';
import { SessionGuard, UserId } from '../../identity/session.guard';
import { InGoodStanding, WithRules } from '../../identity/standing';
import { BeVisible } from '../application/be-visible';
import { ReceivePosition } from '../application/receive-position';
import type { Visibility } from '../domain/visibility';
import { UnavailableFilter } from './unavailable.filter';
import { PositionDto, StartVisibilityDto, VisibilityDto } from './visibility.dto';

/** The person's own visibility (specs/003-visibilidad-cercania/contracts/nearby.openapi.yaml). */
@Controller('visibility')
@UseGuards(SessionGuard)
@UseFilters(UnavailableFilter)
@ApiResponse({ status: 401, type: ErrorDto })
@ApiResponse({ status: 503, type: ErrorDto })
export class VisibilityController {
  constructor(
    private readonly visible: BeVisible,
    private readonly receive: ReceivePosition,
  ) {}

  @Get()
  @ApiOperation({ operationId: 'getVisibility' })
  @ApiResponse({ status: 200, type: VisibilityDto })
  async get(@UserId() userId: string): Promise<VisibilityDto> {
    return told(await this.visible.read(userId));
  }

  @InGoodStanding()
  @Post()
  @WithRules()
  @ApiOperation({ operationId: 'becomeVisible' })
  @ApiBody({ type: StartVisibilityDto })
  @ApiResponse({ status: 201, type: VisibilityDto })
  @ApiResponse({ status: 400, type: ErrorDto })
  @ApiResponse({ status: 409, type: ErrorDto })
  async start(@UserId() userId: string, @Body() body: unknown): Promise<VisibilityDto> {
    const result = await this.visible.start(userId, body);
    if ('started' in result) return told(result.started);
    const code = { code: result.refused };
    if (result.refused === 'UNDER_REVIEW') throw new ForbiddenException(code);
    throw result.refused === 'INCOMPLETE'
      ? new ConflictException(code)
      : new BadRequestException(code);
  }

  @Delete()
  @HttpCode(204)
  @ApiOperation({ operationId: 'hide' })
  @ApiResponse({ status: 204 })
  hide(@UserId() userId: string): Promise<void> {
    return this.visible.hide(userId);
  }

  @InGoodStanding()
  @Put('position')
  @HttpCode(204)
  @ApiOperation({ operationId: 'putPosition' })
  @ApiBody({ type: PositionDto })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, type: ErrorDto })
  @ApiResponse({ status: 409, type: ErrorDto })
  @ApiResponse({ status: 429, type: ErrorDto })
  async position(@UserId() userId: string, @Body() body: unknown): Promise<void> {
    const result = await this.receive.execute(userId, body);
    if (result === 'INVALID_POSITION') throw new BadRequestException({ code: result });
    if (result === 'NOT_VISIBLE') throw new ConflictException({ code: result });
    if (result === 'TOO_SOON') throw new HttpException({ code: result }, 429);
  }
}

const told = (visibility: Visibility | null): VisibilityDto =>
  visibility
    ? { visible: true, id: visibility.id, until: visibility.until.toISOString() }
    : { visible: false };
