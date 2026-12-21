import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';
import { CheckHealth } from '../application/check-health';
import { HealthDto } from './health.dto';

@Controller('health')
export class HealthController {
  constructor(private readonly checkHealth: CheckHealth) {}

  @Get()
  @ApiOperation({
    operationId: 'getHealth',
    summary: 'Whether the server and its database are working',
  })
  @ApiResponse({ status: HttpStatus.OK, description: 'Healthy', type: HealthDto })
  @ApiResponse({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description: 'Not healthy; the database does not answer within 2 seconds',
    type: HealthDto,
  })
  async get(@Res({ passthrough: true }) reply: FastifyReply): Promise<HealthDto> {
    const health = await this.checkHealth.execute();
    reply.status(health.status === 'ok' ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    return health;
  }
}
