import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Put,
  Query,
  Res,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiResponse } from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';
import { ErrorDto } from '../../../error.dto';
import { SessionGuard, UserId } from '../../identity/session.guard';
import { SeeNearby } from '../application/see-nearby';
import { isUuid } from '../domain/visibility';
import { NearbyDto } from './nearby.dto';
import { UnavailableFilter } from './unavailable.filter';

const Id = () => ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } });

/** «Cerca» (specs/003-visibilidad-cercania/contracts/nearby.openapi.yaml). */
@Controller('nearby')
@UseGuards(SessionGuard)
@ApiResponse({ status: 401, type: ErrorDto })
export class NearbyController {
  constructor(private readonly nearby: SeeNearby) {}

  @Get()
  @ApiOperation({ operationId: 'getNearby' })
  @ApiQuery({ name: 'after', required: false, schema: { type: 'string', format: 'uuid' } })
  @ApiResponse({ status: 200, type: NearbyDto })
  @ApiResponse({ status: 400, type: ErrorDto })
  list(@UserId() userId: string, @Query('after') after?: unknown): Promise<NearbyDto> {
    if (after !== undefined && !isUuid(after)) {
      throw new BadRequestException({ code: 'INVALID_PAGE' });
    }
    return this.nearby.list(userId, after);
  }

  @Delete()
  @HttpCode(204)
  @UseFilters(UnavailableFilter)
  @ApiOperation({ operationId: 'disappear' })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 503, type: ErrorDto })
  disappear(@UserId() userId: string): Promise<void> {
    return this.nearby.disappear(userId);
  }

  @Get(':id/photo')
  @ApiOperation({ operationId: 'getNearbyPhoto' })
  @Id()
  @ApiResponse({
    status: 200,
    content: { 'image/jpeg': { schema: { type: 'string', format: 'binary' } } },
  })
  @ApiResponse({ status: 404, type: ErrorDto })
  async photo(
    @UserId() userId: string,
    @Param('id') id: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const jpeg = isUuid(id) ? await this.nearby.photo(userId, id) : null;
    if (!jpeg) throw notFound();
    await reply
      .header('content-type', 'image/jpeg')
      .header('cache-control', 'private, no-store')
      .send(jpeg);
  }

  @Put(':id/dismissal')
  @HttpCode(204)
  @ApiOperation({ operationId: 'dismiss' })
  @Id()
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 404, type: ErrorDto })
  async dismiss(@UserId() userId: string, @Param('id') id: string): Promise<void> {
    if (!isUuid(id) || !(await this.nearby.dismiss(userId, id))) throw notFound();
  }

  @Delete(':id/dismissal')
  @HttpCode(204)
  @ApiOperation({ operationId: 'undoDismissal' })
  @Id()
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 404, type: ErrorDto })
  async undoDismissal(@UserId() userId: string, @Param('id') id: string): Promise<void> {
    if (!isUuid(id) || !(await this.nearby.undoDismissal(userId, id))) throw notFound();
  }
}

/** The same for all: who blocked, who no longer fits, what ended and what never was cannot be told apart. */
const notFound = () => new NotFoundException({ code: 'NOT_FOUND' });
