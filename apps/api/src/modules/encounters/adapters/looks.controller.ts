import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';
import { ErrorDto } from '../../../error.dto';
import { SessionGuard, UserId } from '../../identity/session.guard';
import { InGoodStanding, WithRules } from '../../identity/standing';
import { SeenNotices } from '../../notices/application/seen-notices';
import { AnswerLook } from '../application/answer-look';
import { SeeLooks } from '../application/see-looks';
import { isUuid } from '../domain/visibility';
import { After, Id, notFound, PhotoResponse, pageAfter, sendPhoto } from './card.http';
import { LooksDto, MutualPeopleDto, MutualPersonDto, PeopleDto } from './looks.dto';

/** «Miradas» (specs/004-miradas/contracts/looks.openapi.yaml). */
@Controller('looks')
@UseGuards(SessionGuard)
@ApiResponse({ status: 401, type: ErrorDto })
export class LooksController {
  constructor(
    private readonly looks: SeeLooks,
    private readonly answer: AnswerLook,
    private readonly notices: SeenNotices,
  ) {}

  @Get()
  @ApiOperation({ operationId: 'getLooks' })
  @ApiResponse({ status: 200, type: LooksDto })
  async summary(@UserId() userId: string): Promise<LooksDto> {
    const { nextAt, ...counts } = await this.looks.summary(userId);
    return nextAt ? { ...counts, nextAt: nextAt.toISOString() } : counts;
  }

  @Get('received')
  @ApiOperation({ operationId: 'getReceivedLooks' })
  @After()
  @ApiResponse({ status: 200, type: PeopleDto })
  @ApiResponse({ status: 400, type: ErrorDto })
  async received(@UserId() userId: string, @Query('after') after?: unknown): Promise<PeopleDto> {
    const page = await this.looks.received(userId, pageAfter(after));
    await this.notices.execute(
      userId,
      ['look'],
      page.people.map(({ id }) => id),
    );
    return page;
  }

  @Get('received/:id/photo')
  @ApiOperation({ operationId: 'getReceivedLookPhoto' })
  @Id()
  @PhotoResponse()
  @ApiResponse({ status: 404, type: ErrorDto })
  async receivedPhoto(
    @UserId() userId: string,
    @Param('id') id: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    await sendPhoto(reply, isUuid(id) ? await this.looks.photo(userId, 'received', id) : null);
  }

  @InGoodStanding()
  @Put('received/:id/acceptance')
  @WithRules()
  @ApiOperation({ operationId: 'acceptLook' })
  @Id()
  @ApiResponse({ status: 200, type: MutualPersonDto })
  @ApiResponse({ status: 404, type: ErrorDto })
  async accept(@UserId() userId: string, @Param('id') id: string): Promise<MutualPersonDto> {
    const pair = isUuid(id) ? await this.answer.accept(userId, id) : null;
    if (!pair) throw notFound();
    return pair;
  }

  @Put('received/:id/pass')
  @HttpCode(204)
  @ApiOperation({ operationId: 'passLook' })
  @Id()
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 404, type: ErrorDto })
  async pass(@UserId() userId: string, @Param('id') id: string): Promise<void> {
    if (!isUuid(id) || !(await this.answer.pass(userId, id))) throw notFound();
  }

  @Delete('received/:id/pass')
  @HttpCode(204)
  @ApiOperation({ operationId: 'undoPassLook' })
  @Id()
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 404, type: ErrorDto })
  async undoPass(@UserId() userId: string, @Param('id') id: string): Promise<void> {
    if (!isUuid(id) || !(await this.answer.undoPass(userId, id))) throw notFound();
  }

  @Get('sent')
  @ApiOperation({ operationId: 'getSentLooks' })
  @After()
  @ApiResponse({ status: 200, type: PeopleDto })
  @ApiResponse({ status: 400, type: ErrorDto })
  sent(@UserId() userId: string, @Query('after') after?: unknown): Promise<PeopleDto> {
    return this.looks.sent(userId, pageAfter(after));
  }

  @Get('sent/:id/photo')
  @ApiOperation({ operationId: 'getSentLookPhoto' })
  @Id()
  @PhotoResponse()
  @ApiResponse({ status: 404, type: ErrorDto })
  async sentPhoto(
    @UserId() userId: string,
    @Param('id') id: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    await sendPhoto(reply, isUuid(id) ? await this.looks.photo(userId, 'sent', id) : null);
  }

  @Get('mutual')
  @ApiOperation({ operationId: 'getMutualLooks' })
  @After()
  @ApiResponse({ status: 200, type: MutualPeopleDto })
  @ApiResponse({ status: 400, type: ErrorDto })
  mutual(@UserId() userId: string, @Query('after') after?: unknown): Promise<MutualPeopleDto> {
    return this.looks.mutual(userId, pageAfter(after));
  }

  @Get('mutual/:id/photo')
  @ApiOperation({ operationId: 'getMutualLookPhoto' })
  @Id()
  @PhotoResponse()
  @ApiResponse({ status: 404, type: ErrorDto })
  async mutualPhoto(
    @UserId() userId: string,
    @Param('id') id: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    await sendPhoto(reply, isUuid(id) ? await this.looks.photo(userId, 'mutual', id) : null);
  }

  @Put('mutual/:id/seen')
  @HttpCode(204)
  @ApiOperation({ operationId: 'seeMutualLook' })
  @Id()
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 404, type: ErrorDto })
  async see(@UserId() userId: string, @Param('id') id: string): Promise<void> {
    if (!isUuid(id) || !(await this.looks.see(userId, id))) throw notFound();
    await this.notices.execute(userId, ['mutual', 'again'], [id]);
  }
}
