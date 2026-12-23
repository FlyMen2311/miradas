import {
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { ErrorDto } from '../../../error.dto';
import { SessionGuard, UserId } from '../../identity/session.guard';
import { EvenIfSuspended } from '../../identity/standing';
import { Enter } from '../application/enter';
import { SeeStanding } from '../application/standing';
import { ModerationCodeDto, StandingDto } from './standing.dto';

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
  ) {}

  @EvenIfSuspended()
  @Get('standing')
  @ApiOperation({ operationId: 'getStanding' })
  @ApiResponse({ status: 200, type: StandingDto })
  get(@UserId() userId: string): Promise<StandingDto> {
    return this.standing.read(userId);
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
