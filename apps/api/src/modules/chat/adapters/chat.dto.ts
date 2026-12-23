import { ApiProperty, ApiSchema } from '@nestjs/swagger';

@ApiSchema({ name: 'SendMessage' })
export class SendMessageDto {
  @ApiProperty({ minLength: 1, maxLength: 4000 })
  text!: string;
}

@ApiSchema({ name: 'ReadChat' })
export class ReadChatDto {
  @ApiProperty({ type: 'integer', minimum: 0 })
  number!: number;
}

@ApiSchema({ name: 'Message' })
export class MessageDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: 'integer', minimum: 1 })
  number!: number;

  @ApiProperty()
  mine!: boolean;

  @ApiProperty()
  text!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  sentAt!: Date;

  @ApiProperty({ required: false })
  covered?: boolean;
}

@ApiSchema({ name: 'Messages' })
export class MessagesDto {
  @ApiProperty({ type: [MessageDto], maxItems: 50 })
  messages!: MessageDto[];

  @ApiProperty()
  more!: boolean;
}

@ApiSchema({ name: 'Chat' })
export class ChatDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: 'integer', minimum: 18 })
  age!: number;

  @ApiProperty()
  ticket!: string;

  @ApiProperty({ required: false, type: MessageDto })
  last?: MessageDto;

  @ApiProperty({ type: 'integer', minimum: 0 })
  unread!: number;

  @ApiProperty()
  opened!: boolean;
}

@ApiSchema({ name: 'Chats' })
export class ChatsDto {
  @ApiProperty({ type: [ChatDto], maxItems: 20 })
  chats!: ChatDto[];

  @ApiProperty({ required: false })
  next?: string;
}

@ApiSchema({ name: 'EndedChat' })
export class EndedChatDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  ticket!: string;
}

@ApiSchema({ name: 'EndedChats' })
export class EndedChatsDto {
  @ApiProperty({ type: [EndedChatDto] })
  chats!: EndedChatDto[];
}
