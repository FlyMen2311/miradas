import type {} from '@fastify/multipart';
import {
  ConflictException,
  Controller,
  Get,
  Inject,
  NotFoundException,
  PayloadTooLargeException,
  Put,
  Req,
  Res,
  UnsupportedMediaTypeException,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ErrorDto } from '../../../error.dto';
import { SessionGuard, UserId } from '../../identity/session.guard';
import { WithRules } from '../../identity/standing';
import { PHOTO_STORE, type PhotoStore } from '../application/photo-ports';
import { PROFILE_STORE, type ProfileStore } from '../application/profile-store';
import { SetPhoto } from '../application/set-photo';
import { MeDto } from './me.dto';

const notAPhoto = () => new UnsupportedMediaTypeException({ code: 'NOT_A_PHOTO' });
const tooLarge = () => new PayloadTooLargeException({ code: 'PHOTO_TOO_LARGE' });

/** The one file of the request, field `photo`. */
async function uploaded(request: FastifyRequest): Promise<Buffer> {
  if (!request.isMultipart()) throw notAPhoto();
  try {
    const part = await request.file();
    if (part?.fieldname !== 'photo') throw notAPhoto();
    return await part.toBuffer();
  } catch (error) {
    if ((error as { code?: string }).code === 'FST_REQ_FILE_TOO_LARGE') throw tooLarge();
    // Cut off, more than one part or otherwise unreadable.
    throw notAPhoto();
  }
}

/** The person's own photo; nobody is given anyone else's. */
@Controller('me/photo')
@UseGuards(SessionGuard)
export class PhotoController {
  constructor(
    @Inject(PROFILE_STORE) private readonly profiles: ProfileStore,
    @Inject(PHOTO_STORE) private readonly photos: PhotoStore,
    private readonly setPhoto: SetPhoto,
  ) {}

  @Get()
  @ApiOperation({ operationId: 'getPhoto' })
  @ApiResponse({
    status: 200,
    content: { 'image/jpeg': { schema: { type: 'string', format: 'binary' } } },
  })
  @ApiResponse({ status: 404, type: ErrorDto })
  async get(@UserId() userId: string, @Res() reply: FastifyReply): Promise<void> {
    const key = await this.profiles.photoKey(userId);
    const jpeg = key ? await this.photos.get(key) : null;
    if (!jpeg) throw new NotFoundException({ code: 'NO_PHOTO' });
    await reply
      .header('content-type', 'image/jpeg')
      .header('cache-control', 'private, no-store')
      .send(jpeg);
  }

  @Put()
  @WithRules()
  @ApiOperation({ operationId: 'putPhoto' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['photo'],
      properties: { photo: { type: 'string', format: 'binary' } },
    },
  })
  @ApiResponse({ status: 200, type: MeDto })
  @ApiResponse({ status: 409, type: ErrorDto })
  @ApiResponse({ status: 413, type: ErrorDto })
  @ApiResponse({ status: 415, type: ErrorDto })
  async put(@UserId() userId: string, @Req() request: FastifyRequest): Promise<MeDto> {
    const result = await this.setPhoto.execute(userId, await uploaded(request));
    if ('saved' in result) return result.saved;
    if (result.refused === 'NOT_A_PHOTO') throw notAPhoto();
    if (result.refused === 'PHOTO_TOO_LARGE') throw tooLarge();
    throw new ConflictException({ code: result.refused });
  }
}
