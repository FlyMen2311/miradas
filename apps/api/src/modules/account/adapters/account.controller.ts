import { Controller, Delete, HttpCode, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ErrorDto } from '../../../error.dto';
import { SessionGuard, UserId } from '../../identity/session.guard';
import { DeleteAccount } from '../application/delete-account';

@Controller('me')
@UseGuards(SessionGuard)
export class AccountController {
  constructor(private readonly deleteAccount: DeleteAccount) {}

  /** Removes the person's own account at once, with everything it holds and its sessions. */
  @Delete()
  @HttpCode(204)
  @ApiOperation({ operationId: 'deleteMe' })
  @ApiResponse({ status: 204, description: 'The account is gone.' })
  @ApiResponse({ status: 401, type: ErrorDto })
  async delete(@UserId() userId: string): Promise<void> {
    await this.deleteAccount.execute(userId);
  }
}
