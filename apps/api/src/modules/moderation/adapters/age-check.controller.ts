import type {} from '@fastify/multipart';
import {
  BadRequestException,
  ConflictException,
  Controller,
  HttpCode,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { ErrorDto } from '../../../error.dto';
import { SessionGuard, UserId } from '../../identity/session.guard';
import { AGE_IMAGES, AgeChecking, type AgeImage } from '../application/age-check';

@Controller('me/age-check')
@UseGuards(SessionGuard)
@ApiResponse({ status: 401, type: ErrorDto })
export class AgeCheckController {
  constructor(private readonly ages: AgeChecking) {}

  @Put()
  @HttpCode(204)
  @ApiOperation({ operationId: 'sendAgeCheck' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: [...AGE_IMAGES],
      properties: {
        document: { type: 'string', format: 'binary' },
        selfie: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, type: ErrorDto })
  @ApiResponse({ status: 409, type: ErrorDto })
  async send(@UserId() userId: string, @Req() request: FastifyRequest): Promise<void> {
    const code = await this.ages.send(userId, await uploaded(request));
    if (code === 'done') return;
    throw code === 'NOT_ASKED'
      ? new ConflictException({ code })
      : new BadRequestException({ code });
  }
}

/** The two images, and nothing else. */
async function uploaded(request: FastifyRequest): Promise<Record<AgeImage, Buffer>> {
  const files = new Map<string, Buffer>();
  try {
    for await (const file of request.files({ limits: { files: 2, parts: 2 } })) {
      files.set(file.fieldname, await file.toBuffer());
    }
  } catch (error) {
    const tooLarge = (error as { code?: string }).code === 'FST_REQ_FILE_TOO_LARGE';
    throw new BadRequestException({ code: tooLarge ? 'PHOTO_TOO_LARGE' : 'NOT_A_PHOTO' });
  }
  const [document, selfie] = [files.get('document'), files.get('selfie')];
  if (!document || !selfie) throw new BadRequestException({ code: 'NOT_A_PHOTO' });
  return { document, selfie };
}
