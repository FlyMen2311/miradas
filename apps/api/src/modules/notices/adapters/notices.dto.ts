import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { PLATFORMS } from '../domain/notice';

@ApiSchema({ name: 'Phone' })
export class PhoneDto {
  @ApiProperty({ enum: PLATFORMS })
  platform!: (typeof PLATFORMS)[number];

  @ApiProperty({ minLength: 1, maxLength: 4096 })
  token!: string;
}

@ApiSchema({ name: 'NoticeSettings' })
export class NoticeSettingsDto {
  @ApiProperty()
  looks!: boolean;

  @ApiProperty()
  messages!: boolean;

  @ApiProperty()
  coincidences!: boolean;
}
