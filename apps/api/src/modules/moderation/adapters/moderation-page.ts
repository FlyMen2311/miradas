import { Body, Controller, Get, Inject, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { CLOCK, type Clock } from '../../../clock';
import { field, send } from '../../../pages/page';
import { AGE_IMAGES, AgeChecking, type AgeImage } from '../application/age-check';
import { Appealing } from '../application/appeals';
import { Enter } from '../application/enter';
import { KeepEvidence } from '../application/keep-evidence';
import { Review } from '../application/review';
import { ReviewPhotos } from '../application/review-photos';
import { ModeratorGuard, ModeratorId, noSuchPage, readSession } from './moderation-session';
import { agePage, appealPage, casePage, decidedPage, listPage, photoPage } from './review-views';

const DECIDED_BEFORE = 'Otra persona ha decidido antes. Vale su decisión, no la tuya.';

const PHOTO_GONE =
  'Otra persona ha decidido antes, o quien la envió ha elegido otra. Vuelve a la lista.';
const NOT_CONFIRMED = 'Marca la casilla para confirmar lo que has visto. No se ha hecho nada.';
const KEPT =
  'La cuenta está suspendida y la prueba, guardada. Comunícalo ahora a las autoridades y anota la referencia en la lista.';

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
    private readonly ages: AgeChecking,
    private readonly evidence: KeepEvidence,
    private readonly photos: ReviewPhotos,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  @Get()
  async list(@ModeratorId() moderator: string, @Res() reply: FastifyReply): Promise<void> {
    const [cases, appeals, ages, photos, proofs] = await Promise.all([
      this.review.list(moderator),
      this.appealing.waiting(moderator),
      this.ages.waiting(moderator),
      this.photos.waiting(moderator),
      this.evidence.pending(),
    ]);
    await send(reply, 200, listPage(cases, appeals, ages, photos, proofs, this.clock()));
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
    await sendImage(reply, jpeg);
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

  @Post('denuncias/:id/conservar')
  async keep(
    @ModeratorId() moderator: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    if (field(body, 'sure') !== 'yes') {
      return send(reply, 400, decidedPage('Falta confirmar', NOT_CONFIRMED));
    }
    const result = await this.evidence.keep(moderator, id, field(body, 'reports'));
    if (result !== 'done') {
      const text =
        'La denuncia ha cambiado o ya estaba decidida. Vuelve a abrirla. No se ha hecho nada.';
      return send(reply, 409, decidedPage('No se ha conservado', text));
    }
    return send(reply, 200, decidedPage('Prueba conservada', KEPT));
  }

  @Post('pruebas/:id')
  async told(
    @Param('id') id: string,
    @Body() body: unknown,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const result = await this.evidence.told(id, field(body, 'reference'));
    if (result === 'done')
      return send(reply, 200, decidedPage('Anotado', 'Ya consta que se ha comunicado.'));
    const missing = result === 'INCOMPLETE';
    const text = missing ? 'Escribe la referencia, de 200 letras como mucho.' : DECIDED_BEFORE;
    return send(reply, missing ? 400 : 409, decidedPage('No se ha anotado', text));
  }

  @Get('edades/:id')
  async readAge(
    @ModeratorId() moderator: string,
    @Param('id') id: string,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const file = await this.ages.read(moderator, id);
    if (!file) throw noSuchPage(request);
    await send(reply, 200, agePage(id, file, this.clock()));
  }

  @Get('edades/:id/:image')
  async ageImage(
    @ModeratorId() moderator: string,
    @Param('id') id: string,
    @Param('image') image: string,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const known = AGE_IMAGES.includes(image as AgeImage);
    const jpeg = known ? await this.ages.image(moderator, id, image as AgeImage) : null;
    if (!jpeg) throw noSuchPage(request);
    await sendImage(reply, jpeg);
  }

  @Post('edades/:id')
  async decideAge(
    @ModeratorId() moderator: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const given = { verdict: field(body, 'verdict'), seen: field(body, 'seen') };
    const result = await this.ages.decide(moderator, id, given);
    if (result === 'done') {
      return send(reply, 200, decidedPage('Decidido', 'Las dos imágenes ya no están.'));
    }
    const file = result === 'INCOMPLETE' ? await this.ages.read(moderator, id) : null;
    if (file) return send(reply, 400, agePage(id, file, this.clock(), 'Elige qué has visto.'));
    const text =
      'Otra persona ha decidido antes, o se han enviado otras imágenes. Vuelve a la lista.';
    return send(reply, 409, decidedPage('No se ha decidido', text));
  }

  @Get('fotos/:id')
  async readPhoto(
    @ModeratorId() moderator: string,
    @Param('id') id: string,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const found = await this.photos.read(moderator, id);
    if (!found) throw noSuchPage(request);
    await send(reply, 200, photoPage(found));
  }

  @Get('fotos/:id/imagen')
  async waitingImage(
    @ModeratorId() moderator: string,
    @Param('id') id: string,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const jpeg = await this.photos.image(moderator, id);
    if (!jpeg) throw noSuchPage(request);
    await sendImage(reply, jpeg);
  }

  @Post('fotos/:id')
  async decidePhoto(
    @ModeratorId() moderator: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const result = await this.photos.decide(moderator, id, field(body, 'verdict'));
    if (result === 'done') {
      return send(reply, 200, decidedPage('Decidido', 'La decisión ya tiene efecto.'));
    }
    const found = result === 'INCOMPLETE' ? await this.photos.read(moderator, id) : null;
    if (found) return send(reply, 400, photoPage(found, 'Elige qué has visto.'));
    return send(reply, 409, decidedPage('Ya no espera', PHOTO_GONE));
  }

  @Post('fotos/:id/conservar')
  async keepPhoto(
    @ModeratorId() moderator: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    if (field(body, 'sure') !== 'yes') {
      return send(reply, 400, decidedPage('Falta confirmar', NOT_CONFIRMED));
    }
    const result = await this.photos.keep(moderator, id);
    if (result === 'done') return send(reply, 200, decidedPage('Prueba conservada', KEPT));
    return send(reply, 409, decidedPage('No se ha conservado', PHOTO_GONE));
  }

  @Post('salir')
  async leave(@Req() request: FastifyRequest, @Res() reply: FastifyReply): Promise<void> {
    const session = readSession(request.headers.cookie);
    if (session) await this.enter.leave(session);
    await reply.redirect('/entrar', 303);
  }
}

const sendImage = (reply: FastifyReply, jpeg: Buffer) =>
  reply
    .header('content-type', 'image/jpeg')
    .header('cache-control', 'no-store')
    .header('x-content-type-options', 'nosniff')
    .send(jpeg);
