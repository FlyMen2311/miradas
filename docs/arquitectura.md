# Arquitectura

Cómo está hecho Miradas y por qué. La constitución manda; las decisiones y sus alternativas descartadas están en el
`research.md` de cada spec.

## Stack y versiones

Fijadas en `mise.toml` (herramientas) y `pnpm-lock.yaml` (paquetes). Cambiar una pieza pide spec y plan.

| Pieza | Versión | Entró con |
| --- | --- | --- |
| Node | 26 LTS | 001 |
| pnpm | 12.30 | 001 |
| TypeScript | 6 (la 7 espera a `@nestjs/swagger`) | 001 |
| Expo SDK, con Expo Router | 58 | 001 |
| Reanimated | 4 | 001 |
| Uniwind, con Tailwind | 1.14, 4.3 | 001 |
| NestJS, sobre Fastify | 12.7, 5 | 001 |
| PostgreSQL | 18 | 001 |
| Vitest, Testcontainers, Maestro | | 001 |
| Biome, dependency-cruiser, lefthook, gitleaks | | 001 |
| Better Auth (cuentas y sesiones) | 1.7 | 002 |
| Drizzle (tablas y migraciones) | 0.45 | 002 |
| RustFS (almacén de fotos, por S3), sharp | 1.1, 0.35 | 002 |
| Nodemailer (correo); Mailpit como buzón local | 1.35 (Mailpit) | 002 |
| Valkey (posiciones, solo en memoria y durante minutos), iovalkey | 9.2, 0.4 | 003 |
| expo-location, expo-task-manager | 58 | 003 |

WebSocket (`@nestjs/platform-ws`) solo avisa de que hay algo nuevo en un chat; el contenido va siempre por la API.

## Estructura

```text
apps/
├── api/                    NestJS: un módulo por contexto de negocio en src/modules/
└── app/                    Expo: rutas en src/app/, funcionalidades en src/features/, piezas comunes en src/ui/
packages/
├── design-tokens/          theme.css: los tokens de Brisa, claro y oscuro
└── api-client/             cliente generado desde el contrato OpenAPI de la API
compose.yaml                PostgreSQL, fotos, buzón de pruebas y la API, proyecto «miradas»
```

`apps/` es lo que se ejecuta; `packages/`, lo que se comparte. En la app el código va por funcionalidad, con la lógica
que se prueba sin pantalla separada de los componentes.

## Módulos hexagonales

Un módulo con reglas tiene tres capas:

- `domain/`: las reglas. Solo importa `domain/`.
- `application/`: casos de uso y puertos (interfaces de lo que necesita de fuera). Solo importa `domain/` y
  `application/`.
- `adapters/`: controladores HTTP, repositorios, clientes de proveedores. Implementan los puertos.

Nada de fuera del módulo importa sus `adapters/`, salvo el propio módulo de NestJS que los conecta. dependency-cruiser
(`.dependency-cruiser.cjs`) lo comprueba en `pnpm arch` y la CI falla si se rompe.

Un CRUD sin reglas puede ser controlador + repositorio; pasa a hexagonal con su primera regla.

## Cuentas y datos personales (002)

- `identity`: Better Auth bajo `/v1/auth`, y solo las rutas que usa la app (`auth.route.ts`). La sesión la renueva
  `get-session`, que es quien devuelve la cookie nueva al móvil; `SessionGuard` solo la comprueba.
- `profile`: respuestas y foto. `account`: borrado (app y página `/borrar-cuenta`) y limpieza diaria, con un bloqueo de
  PostgreSQL para que solo la haga una copia de la API.
- Todo cuelga de `user` y se borra con él. Un disparador de `photo` anota en `pending_object_deletion` cada imagen que
  deja de usarse; si el almacén no contesta, la limpieza diaria la borra después.
- De un error inesperado solo se imprime el tipo, el código y el sitio (`unexpected-error.ts`): el mensaje de una consulta
  fallida lleva los datos de la persona.
- Detrás de un proxy hay que dar su dirección en `TRUSTED_PROXIES`; si no, los límites por conexión cuentan a todos juntos.
- Las migraciones están en `apps/api/drizzle/` y se aplican al arrancar la API, por turnos si arrancan varias copias.

## Visibilidad y «Cerca» (003)

- `encounters`: hacerse visible, recibir posiciones y «Cerca». Las posiciones están solo en Valkey, en memoria y durante
  minutos; a PostgreSQL solo llega quiénes han coincidido y hasta cuándo se ve. Si Valkey no contesta, nadie es visible.
- «Cerca» vuelve a comprobar en cada petición si los dos encajan y si hay un bloqueo. Quien no puede verse, sea por lo que
  sea, da el mismo 404: la app no puede saber que alguien le ha bloqueado, quitado o dejado de encajar.
- `safety`: bloqueos y denuncias, con el vale cifrado de cada tarjeta. Al borrarse una cuenta, un disparador les pone 1 año
  de plazo; si vuelve el mismo correo, se recuperan al hacerse visible.
- En la app, `visibility` decide en el móvil cuándo se ha alejado uno del sitio: el punto de partida nunca se envía.
- En Android se sigue visible al cerrar la app: el servicio de `expo-location` mantiene vivos el proceso y su memoria.
  `apps/app/modules/visibility-service` le añade lo que no ofrece: «Ocultarme» en la notificación, el fin a su hora y otro
  intervalo en segundo plano. Un proceso nuevo empieza siempre retirando ese servicio: sin memoria no hay visibilidad.
- La limpieza es cada hora en `encounters` y diaria en `account`.

## Miradas (004)

- También en `encounters`. Mirar exige una coincidencia vigente; responder y ver las listas vuelven a comprobar si encajan.
- Quien mira nunca recibe nada que dependa de lo que haga la otra persona, hasta que las dos quieren. Lo comprueba
  `apps/api/test/looks-secrecy.integration.test.ts`: al tocar las miradas, esa prueba es la que manda.
- Cada cambio entre dos personas espera a los demás entre ellas (cerrojo de las dos, siempre en el mismo orden). Un bloqueo
  borra sus miradas con un disparador.
- Una tarea de cada minuto aplaza las de «Cuando nos separemos» de quienes siguen juntos y une las que se han cruzado.
- En la app, `features/looks`: pregunta cuántas hay cada 8 segundos solo con la app delante, y no guarda nada en el móvil.

## Chat (005)

- Módulo `chat`. Una conversación es la pareja que se ha mirado (`mutual`); al terminar se borra, y con ella sus mensajes.
- Termina siempre por `end_contact` en PostgreSQL, sea por deshacer, bloquear, denunciar o borrar la cuenta. Así quien se
  queda recibe lo mismo en los cuatro casos; lo comprueba `apps/api/test/chat-secrecy.integration.test.ts`.
- Los últimos 50 mensajes quedan ocultos 7 días en `ended_chat`, solo para una denuncia; con ella pasan a `report` 1 año.
- El móvil pone el identificador de cada mensaje, así que reintentar no lo repite. Lo que no ha salido vive solo en memoria.
- El aviso por WebSocket puede perderse: con la conversación abierta se pregunta además cada 8 segundos.
- En la app, `features/chat/chat-state.ts` lleva los mensajes y `features/live` la conexión, solo con la app delante.
  «Os habéis mirado» se abre sola desde las pantallas con menú, nunca encima de una pregunta o de una denuncia a medias.
- Bloquear y denunciar salen de un único sitio, `features/nearby/use-acting.tsx`, en todas las pantallas con otra persona.

## Segunda oportunidad (006)

- También en `encounters`. `mark` es quién ha marcado a quién y hasta cuándo; `reunion`, que dos que se marcaron han vuelto a
  coincidir y falta decírselo. Ni sitio ni posición.
- Nadie recibe nada que dependa de que le hayan marcado, ni de si la otra persona la tiene apagada. Lo comprueba
  `apps/api/test/marks-secrecy.integration.test.ts`.
- Volver a coincidir se decide al anotar la coincidencia, en la misma transacción: las dos marcas vigentes y 20 minutos o más
  desde la última vez juntos (15 separados y los 5 de coincidir).
- Una marca termina por disparadores, sea cual sea el camino (apagar, quitar, bloquear, denunciar, mirarse), y con ella el aviso
  pendiente. La misma revisión de cada minuto de las miradas espera a que se separen y crea la pareja con `again`.
- En la app, `features/marks`. La marca se pone desde «Cerca» y la lista está en el perfil; el aviso es «Os habéis mirado» con
  otro texto.

## Seguridad y moderación (007)

- **Quién puede qué**: `restriction` guarda quién está oculto o suspendido. `SessionGuard` lo mira en cada petición y contesta
  `SUSPENDED`, `UNDER_REVIEW` o `RULES_REQUIRED` (sin las normas de hoy no se publica nada). Los demás no notan la diferencia
  entre suspendida y cuenta borrada.
- **Moderar**: páginas del propio servidor, sin JavaScript. Se entra con un código de la app y otro de una aplicación de
  autenticación. Se autoriza con `node dist/modules/moderation/moderator.js add <correo>` dentro del contenedor.
- **Fotos**: la nueva espera en `photo_candidate` y nadie más la ve hasta que tres modelos la dan por buena o la mira una
  persona. Corren en un hilo de la API, sin red. Si fallan, la foto espera; no se publica sin comprobar.
- **Nombres y mensajes**: una lista de palabras en `moderation/domain/words.ts`. El nombre se rechaza; el mensaje llega tapado,
  y eso se calcula al entregarlo y no se guarda.
- **Edad y pruebas**: cifradas con su propia clave, fuera del almacén de fotos, y con fecha de borrado.
- **En la app**: `features/standing/` pregunta cómo está la cuenta y pone lo que haya que contar encima de todo lo demás.

## Avisos con la app cerrada (008)

- Una mirada, una pareja, un mensaje, una coincidencia o una medida dejan un pendiente en `notice` con un disparador, en su misma
  transacción. `notices` los revisa cada 2 segundos, pregunta otra vez si esa persona puede verlo (`application/announced.ts`) y
  los envía. Lo que no toca o ya no es, no sale.
- El de coincidencia espera a que lleven 15 minutos separados, cuenta por todas las pendientes y deja una hora hasta el siguiente.
- Google (FCM) y Apple (APNs) reciben solo un texto fijo y qué abrir. Sin sus credenciales, todo funciona y no se envía nada.
- `phone` es el móvil de una sesión y desaparece con ella. Su identificador es un dato personal: no va a los registros.
- `PhonesModule` va aparte de `NoticesModule` para que cualquier módulo pueda decir que algo ya se ha visto (`SeenNotices`).

## Puertos locales

Elegidos para no chocar con otros proyectos del mismo ordenador: PostgreSQL en `127.0.0.1:5442`, Valkey en `6389`, API en `3100`, Metro en
`8091`, almacén de fotos en `127.0.0.1:9010` y buzón de pruebas en `127.0.0.1:8035` (web) y `1035` (SMTP). La API se publica solo en `127.0.0.1` salvo con `MIRADAS_API_BIND=0.0.0.0`, para probar desde un móvil real.

## Comprobaciones

`pnpm check` es lo mismo que corre la CI: formato y reglas (Biome), documentos de las specs, tipos (`tsc`), arquitectura
(dependency-cruiser), pruebas (Vitest y `node --test`) y compilación.

## Cerrar la app no es cerrar sesión

En Android, con alguien visible, el proceso sigue vivo al cerrar la app: las pantallas se destruyen y al volver se crean otras,
a veces antes de que las viejas se hayan ido. Por eso lo que se olvida al cerrar sesión va en `useSignedOut`, nunca en la
limpieza de un efecto, y un aviso tocado lo abre siempre la pantalla más nueva (`features/notices/touches.ts`).
