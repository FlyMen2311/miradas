import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  HttpCode,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiProperty, ApiResponse } from '@nestjs/swagger';
import { ErrorDto } from '../../../error.dto';
import { SessionGuard, UserId } from '../../identity/session.guard';
import { EvenIfSuspended } from '../../identity/standing';
import { ApplePermission } from '../application/apple-permission';
import { DeleteAccount } from '../application/delete-account';

export class AppleAuthorizationDto {
  @ApiProperty()
  code!: string;
}

@Controller('me')
@UseGuards(SessionGuard)
export class AccountController {
  constructor(
    private readonly deleteAccount: DeleteAccount,
    private readonly apple: ApplePermission,
  ) {}

  /** Removes the person's own account at once, with everything it holds and its sessions. */
  @EvenIfSuspended()
  @Delete()
  @HttpCode(204)
  @ApiOperation({ operationId: 'deleteMe' })
  @ApiResponse({ status: 204, description: 'The account is gone.' })
  @ApiResponse({ status: 401, type: ErrorDto })
  async delete(@UserId() userId: string): Promise<void> {
    await this.deleteAccount.execute(userId);
  }

  /** The code that the phone got from Apple's dialog, so that deleting the account also ends Apple's permission. */
  @Put('apple-authorization')
  @HttpCode(204)
  @ApiOperation({ operationId: 'putAppleAuthorization' })
  @ApiResponse({ status: 204, description: 'Kept until the account is deleted.' })
  @ApiResponse({ status: 400, type: ErrorDto })
  async keepApple(@UserId() userId: string, @Body() body: AppleAuthorizationDto): Promise<void> {
    const code: unknown = body?.code;
    if (typeof code !== 'string' || code === '' || !(await this.apple.keep(userId, code))) {
      throw new BadRequestException({ code: 'INVALID_CODE' });
    }
  }
}
