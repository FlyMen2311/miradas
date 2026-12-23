import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Inject,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ErrorDto } from '../../../error.dto';
import { SessionGuard, UserId } from '../../identity/session.guard';
import { WithRules } from '../../identity/standing';
import type { ProfileStore } from '../application/profile-store';
import { PROFILE_STORE } from '../application/profile-store';
import { SetBirthDate } from '../application/set-birth-date';
import { UpdateMe, type UpdateMeResult } from '../application/update-me';
import { AgeRangeDto, BirthDateDto, MeDto, ProfilePatchDto, SeeksDto } from './me.dto';

/** The person's own account (specs/002-identidad-perfil/contracts/me.openapi.yaml). */
@Controller('me')
@UseGuards(SessionGuard)
export class MeController {
  constructor(
    @Inject(PROFILE_STORE) private readonly store: ProfileStore,
    private readonly setBirthDate: SetBirthDate,
    private readonly update: UpdateMe,
  ) {}

  @Get()
  @ApiOperation({ operationId: 'getMe' })
  @ApiResponse({ status: 200, type: MeDto })
  @ApiResponse({ status: 401, type: ErrorDto })
  get(@UserId() userId: string): Promise<MeDto> {
    return this.store.read(userId);
  }

  @Put('birth-date')
  @ApiOperation({ operationId: 'putBirthDate' })
  @ApiBody({ type: BirthDateDto })
  @ApiResponse({ status: 200, type: MeDto })
  @ApiResponse({ status: 400, type: ErrorDto })
  @ApiResponse({ status: 403, type: ErrorDto })
  @ApiResponse({ status: 409, type: ErrorDto })
  async putBirthDate(@UserId() userId: string, @Body() body: unknown): Promise<MeDto> {
    const { birthDate } = (body ?? {}) as { birthDate?: unknown };
    const result = await this.setBirthDate.execute(
      userId,
      typeof birthDate === 'string' ? birthDate : '',
    );
    if ('saved' in result) return result.saved;
    if (result.refused === 'invalid') {
      throw new BadRequestException({ code: 'INVALID_BIRTH_DATE' });
    }
    if (result.refused === 'underage') throw new ForbiddenException({ code: 'UNDERAGE' });
    throw new ConflictException({ code: 'BIRTH_DATE_ALREADY_SET' });
  }

  @Put('profile')
  @WithRules()
  @ApiOperation({ operationId: 'putProfile' })
  @ApiBody({ type: ProfilePatchDto })
  @ApiResponse({ status: 200, type: MeDto })
  @ApiResponse({ status: 400, type: ErrorDto })
  async putProfile(@UserId() userId: string, @Body() body: unknown): Promise<MeDto> {
    return saved(await this.update.profile(userId, body));
  }

  @Put('seeks')
  @ApiOperation({ operationId: 'putSeeks' })
  @ApiBody({ type: SeeksDto })
  @ApiResponse({ status: 200, type: MeDto })
  @ApiResponse({ status: 400, type: ErrorDto })
  async putSeeks(@UserId() userId: string, @Body() body: unknown): Promise<MeDto> {
    return saved(await this.update.seeks(userId, body));
  }

  @Delete('seeks')
  @ApiOperation({ operationId: 'withdrawSeeks' })
  @ApiResponse({ status: 200, type: MeDto })
  withdrawSeeks(@UserId() userId: string): Promise<MeDto> {
    return this.update.withdrawSeeks(userId);
  }

  @Put('age-range')
  @ApiOperation({ operationId: 'putAgeRange' })
  @ApiBody({ type: AgeRangeDto })
  @ApiResponse({ status: 200, type: MeDto })
  @ApiResponse({ status: 400, type: ErrorDto })
  async putAgeRange(@UserId() userId: string, @Body() body: unknown): Promise<MeDto> {
    return saved(await this.update.ageRange(userId, body));
  }
}

function saved(result: UpdateMeResult): MeDto {
  if ('saved' in result) return result.saved;
  throw new BadRequestException({ code: result.refused });
}
