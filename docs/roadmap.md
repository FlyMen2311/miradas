# Roadmap de specs

| #   | Spec                   | Entrega                                                                                     | Estado    |
| --- | ---------------------- | ------------------------------------------------------------------------------------------- | --------- |
| 001 | Fundación              | Monorepo, API, app Android e iOS con el diseño Brisa, contenedores, CI                      | Hecha     |
| 002 | Identidad y perfil     | Cuenta con Google o correo, registro con sus preguntas, foto, borrado                       | En curso  |
| 003 | Visibilidad y cercanía | Hacerse visible un rato, detectar que dos personas han coincidido, pantalla «Cerca»         | En curso  |
| 004 | Miradas                | Enviar una mirada ahora o al separarse, aceptarla o dejarla pasar, límite diario            | En curso  |
| 005 | Chat y contactos       | Conversación cuando los dos quieren, guardar el contacto, deshacerlo                        | En curso  |
| 006 | Segunda oportunidad    | Marcar a quien viste; si es mutuo y os volvéis a cruzar, aviso a los dos                    | En curso  |
| 007 | Seguridad              | Bloquear, denunciar, moderar y suspender                                                    | En curso  |
| 008 | Avisos                 | Notificaciones: te han mirado, tienes un mensaje, has coincidido                            | En curso  |
| 009 | Lanzamiento            | Servidor, copias, textos legales, App Store y Google Play                                   | Pendiente |

La app no se abre a nadie sin la 007.

## Decisiones tomadas

1. Nombre: **Miradas** (2026-12-21). Comprobado en `docs/nombre.md`.
2. Solo móvil, Android e iOS, sin web (2026-12-21).
3. Sirve para cualquier sitio donde coincides con alguien, no solo el transporte (2026-12-21).
4. Todo pasa por Spec Kit, como en Cuidacola (2026-12-21).
5. Cada persona puede marcar con qué nacionalidades quiere encontrarse (2026-12-21). Para la 002 y la 003:
   - La nacionalidad propia se declara en el perfil; quien no la declara aparece solo a quien no filtra por ella.
   - Se puede elegir más de una, o todas (lo de partida).
   - Nadie sabe que otro le ha filtrado, como con los rechazos (principio II).
   - Hay que revisar con el asesor legal que filtrar por nacionalidad cabe en el RGPD, en las normas de las tiendas y en
     la ley contra la discriminación, y que nunca se pide ni se infiere el origen étnico.
6. Las preferencias se preguntan al registrarse y se cambian después desde el perfil (2026-12-21): a quién quieres
   conocer, edades, nacionalidades y si activas la segunda oportunidad.
7. Segunda oportunidad (2026-12-21), con estas reglas por el principio II:
   - Solo se marca a alguien con quien ya coincidiste, nunca a desconocidos.
   - Solo avisa si los dos os marcasteis, y a los dos a la vez; si es de un lado, nadie sabe nada.
   - El aviso dice que os habéis vuelto a cruzar, nunca dónde ni a qué distancia, y llega cuando ya os habéis separado.
   - Solo cuenta si los dos sois visibles, sin ubicación en segundo plano aparte (cambiado el 2026-12-23, spec 006). Solo
     para quien lo activa, y se puede apagar cuando se quiera.
8. Stack propio de Miradas (2026-12-21): Expo, NestJS, PostgreSQL y, desde la 003, Valkey para las posiciones.
   Constitución 1.1.0.
9. Diseño: **Brisa**, menta y cristal, en claro y en oscuro según el móvil (2026-12-21). Detalle en `docs/diseno.md`.
10. Formas de abrir cuenta (2026-12-21), para la 002: **Google**, **Apple** y **correo electrónico**. Apple exige
    «Iniciar sesión con Apple» si se ofrece Google (norma 4.8); el correo sirve a quien no quiere usar ninguna de las
    dos. Se entre como se entre, la edad mínima de 18 años se comprueba igual. El botón de Apple entra con la 009
    (2026-12-22): el servidor ya lo admite.
11. Edad (2026-12-22): basta con la fecha de nacimiento declarada; la verificación con documento o selfie llega con la
    007, solo para quien sea denunciado.
12. Cómo se identifica cada persona (2026-12-22): mujer, hombre o persona no binaria; a quién quiere conocer: una o
    varias de esas tres. Dos personas solo se cruzan si cada una busca lo que es la otra.
13. Nacionalidades fuera de la 002 (2026-12-22): no se preguntan ni se guardan hasta la revisión del asesor legal
    (decisión 5); entonces entran con una enmienda a la 002.

## Requisitos de las tiendas

Revisados el 2026-12-21 para que no aparezcan al final. Cada spec los incluye en sus requisitos.

| Spec | Requisito | Por qué |
| --- | --- | --- |
| 002 | Borrar la cuenta desde la app, y también desde una página web | Apple 5.1.1(v); Google Play lo pide en la ficha de seguridad de datos |
| 009 | «Iniciar sesión con Apple» junto a Google, en iPhone: el botón, el envío de su código a `PUT /v1/me/apple-authorization` y las claves del servidor | Apple 4.8; sin él no se publica en la App Store |
| 002 | Mayores de 18 y clasificación de edad de adultos en las dos tiendas | Principio II; apps de citas |
| 003 | Ubicación en segundo plano: aviso propio antes del permiso del sistema, explicando para qué, y solo para quien lo activa | Google Play exige declaración y vídeo; Apple 5.1.5 pide justificarlo |
| 003 | Filtrar por nacionalidad, solo después de la revisión del asesor legal | Normas contra la discriminación de las dos tiendas; RGPD |
| 007 | Denunciar, bloquear, filtrar contenido y un contacto para quejas | Apple 1.2 y Google Play: contenido de usuarios |
| 008 | «Has coincidido con alguien»: sin nombre ni foto, con algo de retraso para que no diga quién está al lado, y se puede apagar en el perfil | Propietario, 2026-12-23; principio II |
| 009 | Las copias de seguridad caducan en 30 días o menos, para que una cuenta borrada desaparezca también de ellas | RGPD; spec 002, FR-007 |
| 009 | Política de privacidad, ficha de privacidad de Apple y de seguridad de datos de Google | Las dos tiendas |
| 009 | Declarar el servicio de ubicación en primer plano, con un vídeo, y la de ubicación en segundo plano si Google la pide | Google Play; spec 003 |
| 009 | Aviso legal sobre la ubicación, los bloqueos y las denuncias que se guardan 1 año, con sus mensajes, y los 7 días de las conversaciones terminadas (005, FR-016 y FR-017), revisado por el asesor | RGPD; spec 003, FR-015 |
| 009 | Probar en un iPhone real que la ubicación sigue con el móvil bloqueado, y hacer en él la lista de la 003 | Spec 003, `checklists/manual.md` |
| 009 | Explicar al revisor de Apple qué aporta Miradas frente a otras apps de citas | Apple 4.3: categoría saturada |
| 009 | Comprobar el logotipo y el nombre en los registros de marcas (EUIPO y OEPM): hay apps de citas llamadas «Wink» y caras con guiño registradas | Propietario |
| 009 | Entrar con Google: pasar la app de «en pruebas» a publicada, botón con el logotipo que pide su guía de marca, y un cliente de Android con la firma de Google Play | Google |
| 009 | La política de privacidad cuenta que Google y Apple reparten los avisos, qué ven y que puede ser fuera de la UE | RGPD; plan 008, D2 |
| 009 | Pantalla de licencias con los avisos de las dependencias | Licencias MIT, Apache-2.0, ISC y OFL: todas permiten una app comercial |

## Pendiente de cuentas o terceros

- Dominio: no se compra todavía (2026-12-21). Hará falta antes de la 002 (correos) y de la 009 (tiendas). Propuesta:
  `miradas.app`; libres el 2026-12-21, en `docs/nombre.md`.
  El identificador de la app ya es `app.miradas` (elegido el 2026-12-21), así que el dominio tiene que ser `miradas.app`.
- Marca: búsqueda de «Miradas» en OEPM y EUIPO, clases 9, 42 y 45.
- Apple Developer y Google Play Console, para publicar. Firebase, para los avisos en Android.
- Proyecto de Google Cloud con su cliente OAuth, para entrar con Google (002). «Iniciar sesión con Apple» (009) necesita
  la cuenta de Apple Developer.
- Asesor legal: privacidad, términos y evaluación de impacto (ubicación y orientación).
