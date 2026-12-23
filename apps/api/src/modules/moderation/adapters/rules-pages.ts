import { Controller, Get, Inject, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';
import { CONFIG, type Config } from '../../../config/env';
import { asText, page, send } from '../../../pages/page';
import { RULES_VERSION } from '../domain/rules-version';

const RULES = page(
  'Normas de Miradas',
  `<p>Versión ${RULES_VERSION}. Valen para todas las personas que usan la app.</p>
<h2>Lo que no se permite</h2>
<ul>
<li><strong>Tener menos de 18 años.</strong> Miradas es solo para personas adultas.</li>
<li><strong>Hacerse pasar por otra persona,</strong> con su foto o con su nombre.</li>
<li><strong>Acosar, amenazar, insultar o discriminar,</strong> dentro de la app o usando lo que sabes por ella.</li>
<li><strong>Seguir a alguien</strong> o intentar averiguar dónde está.</li>
<li><strong>Fotos con desnudos, violencia o armas,</strong> o en las que no se te vea la cara.</li>
<li><strong>Nombres ofensivos</strong> o con teléfonos, direcciones o anuncios.</li>
<li><strong>Vender, estafar o pedir dinero.</strong></li>
<li><strong>Cualquier abuso o explotación sexual de menores.</strong> <a href="/proteccion-menores">Cómo los protegemos</a>.</li>
</ul>
<h2>Qué pasa si no se cumplen</h2>
<p>Una persona revisa cada denuncia. Puede retirar la foto o el nombre, avisar, suspender la cuenta 7 días o para siempre, o pedir que se demuestre la edad. A quien le pasa se le explica qué norma ha incumplido, y nunca quién le ha denunciado.</p>
<p>Un programa nuestro comprueba las fotos, los nombres y los mensajes para encontrar lo que no se permite. No los enviamos a otras empresas. Nadie se queda sin cuenta por lo que diga el programa: eso lo decide una persona.</p>
<h2>Si crees que nos hemos equivocado</h2>
<p>Puedes reclamar una vez cada medida, desde la app, durante 6 meses. Te contesta una persona en 7 días.</p>
<h2>Si alguien no las cumple</h2>
<p>Toca «Denunciar» donde veas a esa persona. Dejaréis de veros y no sabrá que has sido tú. Si corres peligro, llama al 112.</p>
<p><a href="/contacto">Escríbenos</a></p>`,
);

const MINORS = (contact: string) =>
  page(
    'Protección de menores',
    `<p>Miradas es solo para mayores de 18 años. No permitimos ninguna forma de abuso ni explotación sexual de menores: ni imágenes, ni mensajes, ni intentos de contactar con ellos.</p>
<h2>Qué hacemos</h2>
<ul>
<li>Pedimos la fecha de nacimiento antes que nada y no dejamos entrar a quien tiene menos de 18 años.</li>
<li>Si alguien denuncia que una persona parece menor, su perfil se oculta en ese momento hasta que lo revisamos.</li>
<li>Si vemos abuso de menores, suspendemos la cuenta, conservamos la prueba y lo comunicamos a las autoridades.</li>
</ul>
<h2>Cómo avisarnos</h2>
<p>En la app, toca «Denunciar» y elige «Parece menor de 18 años». Sin cuenta, escribe a ${contact}. Es también el contacto para las autoridades y para las tiendas de aplicaciones.</p>
<p>Si un menor corre peligro ahora, llama al 112. En España también puedes llamar al 116 111, el teléfono de ayuda a la infancia.</p>
<p><a href="/normas">Todas las normas</a></p>`,
  );

const CONTACT = (contact: string) =>
  page(
    'Contacto',
    `<p>Para quejas, dudas o cualquier problema con Miradas, escribe a ${contact}.</p>
<p>Si es sobre otra persona, es más rápido denunciarla desde la app. Si te hemos avisado o suspendido, puedes reclamar allí mismo.</p>
<ul><li><a href="/normas">Normas de Miradas</a></li><li><a href="/proteccion-menores">Protección de menores</a></li><li><a href="/borrar-cuenta">Borrar tu cuenta</a></li></ul>`,
  );

/** For anyone, with an account or without it (FR-016, FR-018). */
@ApiExcludeController()
@Controller()
export class RulesPages {
  private readonly contact: string;

  constructor(@Inject(CONFIG) { MAIL_FROM }: Config) {
    // «Miradas <address>», or the address alone.
    const address = asText(MAIL_FROM.match(/<([^>]+)>/)?.[1] ?? MAIL_FROM);
    this.contact = `<a href="mailto:${address}">${address}</a>`;
  }

  @Get('normas')
  async rules(@Res() reply: FastifyReply): Promise<void> {
    await send(reply, 200, RULES);
  }

  @Get('proteccion-menores')
  async minors(@Res() reply: FastifyReply): Promise<void> {
    await send(reply, 200, MINORS(this.contact));
  }

  @Get('contacto')
  async write(@Res() reply: FastifyReply): Promise<void> {
    await send(reply, 200, CONTACT(this.contact));
  }
}
