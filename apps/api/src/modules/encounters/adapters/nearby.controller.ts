import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpException,
  Param,
  Put,
  Query,
  Res,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';
import { ErrorDto } from '../../../error.dto';
import { SessionGuard, UserId } from '../../identity/session.guard';
import { InGoodStanding, WithRules } from '../../identity/standing';
import { SeenNotices } from '../../notices/application/seen-notices';
import { SeeNearby } from '../application/see-nearby';
import { SendLook } from '../application/send-look';
import { isUuid } from '../domain/visibility';
import { After, Id, notFound, PhotoResponse, pageAfter, sendPhoto } from './card.http';
import { SendLookDto } from './looks.dto';
import { NearbyDto } from './nearby.dto';
import { UnavailableFilter } from './unavailable.filter';

/** «Cerca» (specs/003-visibilidad-cercania/contracts/nearby.openapi.yaml, and looks.openapi.yaml of 004). */
@Controller('nearby')
@UseGuards(SessionGuard)
@ApiResponse({ status: 401, type: ErrorDto })
export class NearbyController {
  constructor(
    private readonly nearby: SeeNearby,
    private readonly looks: SendLook,
    private readonly notices: SeenNotices,
  ) {}

  @Get()
  @ApiOperation({ operationId: 'getNearby' })
  @After()
  @ApiResponse({ status: 200, type: NearbyDto })
  @ApiResponse({ status: 400, type: ErrorDto })
  async list(@UserId() userId: string, @Query('after') after?: unknown): Promise<NearbyDto> {
    const page = await this.nearby.list(userId, pageAfter(after));
    await this.notices.execute(
      userId,
      ['coincidence'],
      page.people.map(({ id }) => id),
    );
    return page;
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
  @PhotoResponse()
  @ApiResponse({ status: 404, type: ErrorDto })
  async photo(
    @UserId() userId: string,
    @Param('id') id: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    await sendPhoto(reply, isUuid(id) ? await this.nearby.photo(userId, id) : null);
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

  @InGoodStanding()
  @Put(':id/look')
  @HttpCode(204)
  @WithRules()
  @ApiOperation({ operationId: 'look' })
  @Id()
  @ApiBody({ type: SendLookDto })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, type: ErrorDto })
  @ApiResponse({ status: 404, type: ErrorDto })
  @ApiResponse({ status: 429, type: ErrorDto })
  async look(
    @UserId() userId: string,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<void> {
    const result = isUuid(id) ? await this.looks.execute(userId, id, body) : 'gone';
    if (result === 'invalid') throw new BadRequestException({ code: 'INVALID_LOOK' });
    if (result === 'gone') throw notFound();
    if (result === 'none left') throw new HttpException({ code: 'NO_LOOKS_LEFT' }, 429);
  }
}
