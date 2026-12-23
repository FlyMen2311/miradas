import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { ErrorDto } from '../../../error.dto';
import { SessionGuard, UserId } from '../../identity/session.guard';
import { EvenIfSuspended } from '../../identity/standing';
import { SeenNotices } from '../../notices/application/seen-notices';
import { Appealing } from '../application/appeals';
import { Enter } from '../application/enter';
import { ReviewPhotos } from '../application/review-photos';
import { SeeStanding } from '../application/standing';
import { AcceptRulesDto, AppealDto, ModerationCodeDto, StandingDto } from './standing.dto';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const notFound = () => new NotFoundException({ code: 'NOT_FOUND' });

/** What moderation has to do with the person who asks. */
@Controller('me')
@UseGuards(SessionGuard)
@ApiResponse({ status: 401, type: ErrorDto })
export class StandingController {
  constructor(
    private readonly standing: SeeStanding,
    private readonly enter: Enter,
    private readonly appealing: Appealing,
    private readonly photos: ReviewPhotos,
    private readonly notices: SeenNotices,
  ) {}

  @EvenIfSuspended()
  @Get('standing')
  @ApiOperation({ operationId: 'getStanding' })
  @ApiResponse({ status: 200, type: StandingDto })
  async get(@UserId() userId: string): Promise<StandingDto> {
    const standing = await this.standing.read(userId);
    await this.notices.execute(userId, ['account'], ['']);
    return standing;
  }

  @EvenIfSuspended()
  @Put('measures/:id/seen')
  @HttpCode(204)
  @ApiOperation({ operationId: 'seeMeasure' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 404, type: ErrorDto })
  async see(@UserId() userId: string, @Param('id') id: string): Promise<void> {
    if (!UUID.test(id) || !(await this.standing.seeMeasure(userId, id))) throw notFound();
  }

  @EvenIfSuspended()
  @Post('measures/:id/appeal')
  @HttpCode(204)
  @ApiOperation({ operationId: 'appealMeasure' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiBody({ type: AppealDto })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, type: ErrorDto })
  @ApiResponse({ status: 404, type: ErrorDto })
  @ApiResponse({ status: 409, type: ErrorDto })
  async appeal(
    @UserId() userId: string,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<void> {
    const code = await this.appealing.make(userId, id, body);
    if (code === 'done') return;
    if (code === 'INVALID') throw new BadRequestException({ code });
    if (code === 'NOT_FOUND') throw notFound();
    throw new ConflictException({ code });
  }

  @Post('photo/review')
  @HttpCode(204)
  @ApiOperation({ operationId: 'askPhotoReview' })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 409, type: ErrorDto })
  async askReview(@UserId() userId: string): Promise<void> {
    const code = await this.photos.ask(userId);
    if (code !== 'done') throw new ConflictException({ code });
  }

  @Put('rules')
  @HttpCode(204)
  @ApiOperation({ operationId: 'acceptRules' })
  @ApiBody({ type: AcceptRulesDto })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 409, type: ErrorDto })
  async acceptRules(@UserId() userId: string, @Body() body: unknown): Promise<void> {
    const version = (body as Partial<AcceptRulesDto> | undefined)?.version;
    if (!(await this.standing.acceptRules(userId, version))) {
      throw new ConflictException({ code: 'RULES_CHANGED' });
    }
  }

  @Put('report-answers/seen')
  @HttpCode(204)
  @ApiOperation({ operationId: 'seeReportAnswers' })
  @ApiResponse({ status: 204 })
  async seeAnswers(@UserId() userId: string): Promise<void> {
    await this.standing.seeReportAnswers(userId);
  }

  /** For anyone else, as if there were no such route. */
  @Post('moderation-code')
  @HttpCode(200)
  @ApiOperation({ operationId: 'createModerationCode' })
  @ApiResponse({ status: 200, type: ModerationCodeDto })
  @ApiResponse({ status: 404, type: ErrorDto })
  async code(@UserId() userId: string): Promise<ModerationCodeDto> {
    const code = await this.enter.code(userId);
    if (!code) throw notFound();
    return code;
  }
}
