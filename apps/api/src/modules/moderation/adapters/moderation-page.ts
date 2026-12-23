import { Body, Controller, Get, Inject, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { CLOCK, type Clock } from '../../../clock';
import { field, send } from '../../../pages/page';
import { Appealing } from '../application/appeals';
import { Enter } from '../application/enter';
import { Review } from '../application/review';
import { ModeratorGuard, ModeratorId, noSuchPage, readSession } from './moderation-session';
import { appealPage, casePage, decidedPage, listPage } from './review-views';

const DECIDED_BEFORE = 'Otra persona ha decidido antes. Vale su decisión, no la tuya.';

const REFUSED = {
  INCOMPLETE:
    'Elige qué se hace. Si no la descartas, elige también la norma y escribe la explicación.',
  NOT_POSSIBLE: 'Esa medida ya no se puede tomar con esta persona. Elige otra.',
};

@ApiExcludeController()
@Controller('moderacion')
@UseGuards(ModeratorGuard)
export class ModerationPage {
  constructor(
    private readonly enter: Enter,
    private readonly review: Review,
    private readonly appealing: Appealing,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  @Get()
  async list(@ModeratorId() moderator: string, @Res() reply: FastifyReply): Promise<void> {
    await send(
      reply,
      200,
      listPage(
        await this.review.list(moderator),
        await this.appealing.waiting(moderator),
        this.clock(),
      ),
    );
  }

  @Get('denuncias/:id')
  async read(
    @ModeratorId() moderator: string,
    @Param('id') id: string,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const file = await this.review.read(moderator, id);
    if (!file) throw noSuchPage(request);
    await send(reply, 200, casePage(id, file, this.clock()));
  }

  @Get('denuncias/:id/foto')
  async photo(
    @ModeratorId() moderator: string,
    @Param('id') id: string,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const jpeg = await this.review.photo(moderator, id);
    if (!jpeg) throw noSuchPage(request);
    await reply
      .header('content-type', 'image/jpeg')
      .header('cache-control', 'no-store')
      .header('x-content-type-options', 'nosniff')
      .send(jpeg);
  }

  @Post('denuncias/:id')
  async decide(
    @ModeratorId() moderator: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const result = await this.review.decide(moderator, {
      reports: field(body, 'reports'),
      kind: field(body, 'kind'),
      rule: field(body, 'rule'),
      note: field(body, 'note'),
    });
    if (result === 'done') {
      return send(reply, 200, decidedPage('Decidido', 'La decisión ya tiene efecto.'));
    }
    const file = result === 'ALREADY_DECIDED' ? null : await this.review.read(moderator, id);
    if (result === 'ALREADY_DECIDED' || !file) {
      return send(reply, 409, decidedPage('Ya estaba decidido', DECIDED_BEFORE));
    }
    const note = field(body, 'note');
    return send(reply, 400, casePage(id, file, this.clock(), REFUSED[result], note));
  }

  @Get('reclamaciones/:id')
  async readAppeal(
    @ModeratorId() moderator: string,
    @Param('id') id: string,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const file = await this.appealing.read(moderator, id);
    if (!file) throw noSuchPage(request);
    await send(reply, 200, appealPage(id, file));
  }

  @Post('reclamaciones/:id')
  async answer(
    @ModeratorId() moderator: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const text = field(body, 'answer');
    const given = { verdict: field(body, 'verdict'), text };
    const result = await this.appealing.answer(moderator, id, given);
    if (result === 'done') {
      return send(
        reply,
        200,
        decidedPage('Respondida', 'La persona leerá tu respuesta en la app.'),
      );
    }
    const file = result === 'INCOMPLETE' ? await this.appealing.read(moderator, id) : null;
    if (!file) return send(reply, 409, decidedPage('Ya estaba respondida', DECIDED_BEFORE));
    const error = 'Elige una decisión y escribe la respuesta.';
    return send(reply, 400, appealPage(id, file, error, text));
  }

  @Post('salir')
  async leave(@Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    const session = readSession(request.headers.cookie);
    if (session) await this.enter.leave(session);
    await reply.redirect('/entrar', 303);
  }
}
