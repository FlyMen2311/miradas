# Roadmap de specs

| #   | Spec                   | Entrega                                                                                     | Estado    |
| --- | ---------------------- | ------------------------------------------------------------------------------------------- | --------- |
| 001 | Fundación              | Monorepo, API, app Android e iOS con el diseño elegido, contenedores, CI                    | Borrador  |
| 002 | Identidad y perfil     | Registro, mayoría de edad, foto, nacionalidad, a quién quieres conocer, borrado de cuenta   | Pendiente |
| 003 | Visibilidad y cercanía | Hacerse visible un rato, detectar que dos personas han coincidido, pantalla «Cerca», filtros | Pendiente |
| 004 | Miradas                | Enviar una mirada ahora o al separarse, aceptarla o dejarla pasar, límite diario            | Pendiente |
| 005 | Chat y contactos       | Conversación cuando los dos quieren, guardar el contacto, deshacerlo                        | Pendiente |
| 006 | Seguridad              | Bloquear, denunciar, moderar y suspender                                                    | Pendiente |
| 007 | Avisos                 | Notificaciones: te han mirado, tienes un mensaje                                            | Pendiente |
| 008 | Lanzamiento            | Servidor, copias, textos legales, App Store y Google Play                                   | Pendiente |

La app no se abre a nadie sin la 006.

## Decisiones tomadas

1. Nombre: **Miradas** (2026-12-21). Comprobado en `docs/nombre.md`.
2. Solo móvil, Android e iOS, sin web (2026-12-21).
3. Sirve para cualquier sitio donde coincides con alguien, no solo el transporte (2026-12-21).
4. Todo pasa por Spec Kit, como en Cuidacola (2026-12-21).
5. Cada persona puede marcar qué nacionalidades quiere que le salgan (2026-12-21). Para la 002 y la 003:
   - La nacionalidad propia se declara en el perfil; quien no la declara aparece solo a quien no filtra por ella.
   - Se puede elegir más de una, o todas (lo de partida).
   - Nadie sabe que otro le ha filtrado, como con los rechazos (principio II).
   - Hay que revisar con el asesor legal que filtrar por nacionalidad cabe en el RGPD, en las normas de las tiendas y en
     la ley contra la discriminación, y que nunca se pide ni se infiere el origen étnico.

## Decisiones abiertas

- Diseño: Cruce, Penumbra o Cartel (hace falta para la 001).
  Lienzo: https://claude.ai/artifact/X2XK3msLFqscMH2Cfo13TA

## Pendiente de cuentas o terceros

- Dominio: no se compra todavía (2026-12-21). Hará falta antes de la 002 (correos) y de la 008 (tiendas). Propuesta:
  `miradas.app`; libres el 2026-12-21, en `docs/nombre.md`.
- Marca: búsqueda de «Miradas» en OEPM y EUIPO, clases 9, 42 y 45.
- Apple Developer y Google Play Console, para publicar. Firebase, para los avisos en Android.
- Asesor legal: privacidad, términos y evaluación de impacto (ubicación y orientación).
