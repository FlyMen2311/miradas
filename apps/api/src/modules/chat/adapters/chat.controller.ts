import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpException,
  NotFoundException,
  Param,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse } from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';
import { ErrorDto } from '../../../error.dto';
import { isUuid } from '../../encounters/domain/visibility';
import { SessionGuard, UserId } from '../../identity/session.guard';
import { InGoodStanding, WithRules } from '../../identity/standing';
import { SeenNotices } from '../../notices/application/seen-notices';
import { EndChat } from '../application/end-chat';
import type { Which } from '../application/ports';
import { ReadChat } from '../application/read-chat';
import { SeeChat } from '../application/see-chat';
import { SeeChats } from '../application/see-chats';
import { SeeEndedChats } from '../application/see-ended-chats';
import { SendMessage } from '../application/send-message';
import {
  ChatDto,
  ChatsDto,
  EndedChatsDto,
  MessageDto,
  MessagesDto,
  ReadChatDto,
  SendMessageDto,
} from './chat.dto';

const Uuid = (name: string) => ApiParam({ name, schema: { type: 'string', format: 'uuid' } });
const FromNumber = (name: string, minimum: number) =>
  ApiQuery({ name, required: false, schema: { type: 'integer', minimum } });

/** The same for a chat of others, one that ended and one that never was (FR-002, FR-008). */
const notFound = () => new NotFoundException({ code: 'NOT_FOUND' });

@Controller()
@UseGuards(SessionGuard)
@ApiResponse({ status: 401, type: ErrorDto })
export class ChatController {
  constructor(
    private readonly chats: SeeChats,
    private readonly chat: SeeChat,
    private readonly sending: SendMessage,
    private readonly reading: ReadChat,
    private readonly ending: EndChat,
    private readonly endedChats: SeeEndedChats,
    private readonly notices: SeenNotices,
  ) {}

  @Get('chats')
  @ApiOperation({ operationId: 'getChats' })
  @ApiQuery({ name: 'after', required: false, schema: { type: 'string', maxLength: 200 } })
  @ApiResponse({ status: 200, type: ChatsDto })
  @ApiResponse({ status: 400, type: ErrorDto })
  async list(@UserId() userId: string, @Query('after') after?: unknown): Promise<ChatsDto> {
    const page =
      after === undefined || typeof after === 'string'
        ? await this.chats.page(userId, after)
        : null;
    if (!page) throw new BadRequestException({ code: 'INVALID_PAGE' });
    return page;
  }

  @Get('chats/:id')
  @ApiOperation({ operationId: 'getChat' })
  @Uuid('id')
  @ApiResponse({ status: 200, type: ChatDto })
  @ApiResponse({ status: 404, type: ErrorDto })
  async one(@UserId() userId: string, @Param('id') id: string): Promise<ChatDto> {
    const chat = isUuid(id) ? await this.chats.one(userId, id) : null;
    if (!chat) throw notFound();
    return chat;
  }

  @Delete('chats/:id')
  @HttpCode(204)
  @ApiOperation({ operationId: 'endChat' })
  @Uuid('id')
  @ApiResponse({ status: 204 })
  async end(@UserId() userId: string, @Param('id') id: string): Promise<void> {
    if (isUuid(id)) await this.ending.execute(userId, id);
  }

  @Get('chats/:id/messages')
  @ApiOperation({ operationId: 'getMessages' })
  @Uuid('id')
  @FromNumber('after', 0)
  @FromNumber('before', 1)
  @ApiResponse({ status: 200, type: MessagesDto })
  @ApiResponse({ status: 400, type: ErrorDto })
  @ApiResponse({ status: 404, type: ErrorDto })
  async messages(
    @UserId() userId: string,
    @Param('id') id: string,
    @Query('before') before?: unknown,
    @Query('after') after?: unknown,
  ): Promise<MessagesDto> {
    const which = whichOnes(before, after);
    if (!which) throw new BadRequestException({ code: 'INVALID_PAGE' });
    const found = isUuid(id) ? await this.chat.messages(userId, id, which) : null;
    if (!found) throw notFound();
    return found;
  }

  @InGoodStanding()
  @Put('chats/:id/messages/:messageId')
  @WithRules()
  @ApiOperation({ operationId: 'sendMessage' })
  @Uuid('id')
  @Uuid('messageId')
  @ApiBody({ type: SendMessageDto })
  @ApiResponse({ status: 200, type: MessageDto })
  @ApiResponse({ status: 400, type: ErrorDto })
  @ApiResponse({ status: 404, type: ErrorDto })
  @ApiResponse({ status: 409, type: ErrorDto })
  @ApiResponse({
    status: 429,
    type: ErrorDto,
    headers: { 'Retry-After': { schema: { type: 'integer' } } },
  })
  async send(
    @UserId() userId: string,
    @Param('id') id: string,
    @Param('messageId') messageId: string,
    @Body() body: unknown,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<MessageDto> {
    const sent =
      isUuid(id) && isUuid(messageId)
        ? await this.sending.execute(userId, id.toLowerCase(), messageId.toLowerCase(), body)
        : 'NOT_FOUND';
    if (sent === 'NOT_FOUND') throw notFound();
    if (sent === 'INVALID') throw new BadRequestException({ code: 'INVALID_MESSAGE' });
    if (sent === 'WAIT_FOR_ANSWER') throw new ConflictException({ code: sent });
    if ('wait' in sent) {
      reply.header('Retry-After', String(sent.wait));
      throw new HttpException({ code: 'TOO_MANY_MESSAGES' }, 429);
    }
    return sent.message;
  }

  @Put('chats/:id/read')
  @HttpCode(204)
  @ApiOperation({ operationId: 'markChatRead' })
  @Uuid('id')
  @ApiBody({ type: ReadChatDto })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, type: ErrorDto })
  @ApiResponse({ status: 404, type: ErrorDto })
  async read(
    @UserId() userId: string,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<void> {
    const result = isUuid(id) ? await this.reading.execute(userId, id, body) : 'NOT_FOUND';
    if (result === 'NOT_FOUND') throw notFound();
    if (result === 'INVALID') throw new BadRequestException({ code: 'INVALID_NUMBER' });
    await this.notices.execute(userId, ['message', 'mutual', 'again'], [id]);
  }

  @Get('ended-chats')
  @ApiOperation({ operationId: 'getEndedChats' })
  @ApiResponse({ status: 200, type: EndedChatsDto })
  async ended(@UserId() userId: string): Promise<EndedChatsDto> {
    return { chats: await this.endedChats.execute(userId) };
  }
}

/** Not both. The numbers of a chat fit in a PostgreSQL integer. */
function whichOnes(before: unknown, after: unknown): Which | null {
  if (before !== undefined && after !== undefined) return null;
  if (before === undefined && after === undefined) return {};
  const asked = before ?? after;
  if (typeof asked !== 'string' || !/^\d{1,9}$/.test(asked)) return null;
  const number = +asked;
  if (after !== undefined) return { after: number };
  return number > 0 ? { before: number } : null;
}
