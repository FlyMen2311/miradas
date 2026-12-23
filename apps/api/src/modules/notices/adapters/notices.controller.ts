import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ErrorDto } from '../../../error.dto';
import { SessionGuard, SessionId, UserId } from '../../identity/session.guard';
import { EvenIfSuspended } from '../../identity/standing';
import { NOTICE_STORE, type NoticeStore, PHONES, type Phones } from '../application/ports';
import { parsePhone, parseSettings } from '../domain/notice';
import { NoticeSettingsDto, PhoneDto } from './notices.dto';

const invalid = () => new BadRequestException({ code: 'INVALID' });

/** Which phone tells each person, and of what. Also while suspended: what concerns their account is told. */
@Controller('me')
@UseGuards(SessionGuard)
@ApiResponse({ status: 401, type: ErrorDto })
export class NoticesController {
  constructor(
    @Inject(PHONES) private readonly phones: Phones,
    @Inject(NOTICE_STORE) private readonly notices: NoticeStore,
  ) {}

  @EvenIfSuspended()
  @Put('phone')
  @HttpCode(204)
  @ApiOperation({ operationId: 'registerPhone' })
  @ApiBody({ type: PhoneDto })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, type: ErrorDto })
  async register(@SessionId() sessionId: string, @Body() body: unknown): Promise<void> {
    const phone = parsePhone(body);
    if (!phone) throw invalid();
    await this.phones.register(sessionId, phone);
  }

  @EvenIfSuspended()
  @Delete('phone')
  @HttpCode(204)
  @ApiOperation({ operationId: 'forgetPhone' })
  @ApiResponse({ status: 204 })
  forget(@SessionId() sessionId: string): Promise<void> {
    return this.phones.forget(sessionId);
  }

  @EvenIfSuspended()
  @Get('notices')
  @ApiOperation({ operationId: 'getNoticeSettings' })
  @ApiResponse({ status: 200, type: NoticeSettingsDto })
  settings(@UserId() userId: string): Promise<NoticeSettingsDto> {
    return this.notices.settings(userId);
  }

  @EvenIfSuspended()
  @Put('notices')
  @HttpCode(204)
  @ApiOperation({ operationId: 'putNoticeSettings' })
  @ApiBody({ type: NoticeSettingsDto })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, type: ErrorDto })
  async save(@UserId() userId: string, @Body() body: unknown): Promise<void> {
    const settings = parseSettings(body);
    if (!settings) throw invalid();
    await this.notices.saveSettings(userId, settings);
  }
}
