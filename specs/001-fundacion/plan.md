# Plan 001: Fundación

**Rama**: `001-fundacion` | **Fecha**: 2026-12-21 | **Spec**: [spec.md](spec.md)

Estado: borrador, pendiente de aprobación del propietario.

## Resumen

Un monorepo con la API y la app. La API (NestJS) expone `GET /v1/health`, que comprueba de verdad la base de datos. La
app (Expo) abre la bienvenida de Brisa en claro y en oscuro, con el fondo en movimiento y los paneles de cristal, y
avisa si no hay servidor, con un botón para reintentar. La CI lo comprueba todo en cada pull request: formato, tipos,
arquitectura, pruebas, secretos, contenedores, compilaciones de Android e iOS y pruebas de extremo a extremo en un
emulador Android. Los porqués de cada decisión están en [research.md](research.md).

## Contexto técnico

- **Lenguaje**: TypeScript 6 en todo; Node 26 LTS.
- **App**: Expo SDK 58 con Expo Router; Reanimated 4; Uniwind con Tailwind 4; expo-blur; react-native-svg;
  Plus Jakarta Sans; lucide-react-native; i18next con expo-localization.
- **API**: NestJS 12 sobre Fastify; `@nestjs/swagger` para OpenAPI; Zod para validar la configuración; `pg` para la
  sonda de la base de datos.
- **Contrato**: OpenAPI 3.1 generado por la API; cliente con `@hey-api/openapi-ts` en `packages/api-client`.
- **Datos**: PostgreSQL 18 en contenedor. Sin tablas ni Drizzle todavía (entran con la 002); sin Valkey (entra con la
  003).
- **Pruebas**: Vitest (unidad e integración), Testcontainers (PostgreSQL real), Maestro (extremo a extremo en Android).
- **Plataformas**: Android 8 o superior e iOS 16 o superior, en vertical. Se ve en móviles reales con Expo Go; la CI
  compila Android en Linux e iOS para simulador en macOS.
- **Rendimiento**: bienvenida en menos de 3 s y animaciones a 60 imágenes por segundo en un Android de gama media
  (SC-002, SC-005). La app deja de esperar al servidor a los 10 s.
- **Restricciones**: ningún permiso del móvil (FR-009); puertos que no chocan con otros proyectos locales (FR-006).
- **Alcance**: una pantalla con tres estados, una ruta de API y un servicio de datos.

## Comprobación de la constitución (1.1.0)

Antes y después del diseño: **pasa, sin excepciones**.

| Principio | Cómo se cumple en la 001 |
| --- | --- |
| I. La spec va primero | Spec aprobada el 2026-12-21. Plan, tareas y `/speckit-analyze` entran en `main` antes del código; la CI lo vigila. |
| II. Seguridad de las personas | Aún no hay personas ni ubicación. El módulo `health` deja el molde hexagonal donde vivirá «quién ve a quién». |
| III. Privacidad | No se guarda ningún dato personal; la API no registra IP ni cabeceras. gitleaks en la CI y antes de cada commit. |
| IV. Hexagonal | `health` con `domain/`, `application/` y `adapters/`. dependency-cruiser hace fallar la CI si el dominio importa otra cosa. |
| V. Pruebas | Test antes del código en dominio y caso de uso; integración contra PostgreSQL real; Maestro para las historias 1 y 2; la historia 3, levantando los contenedores en la CI. |
| VI. Contratos | Ruta bajo `/v1`, contrato en [contracts/health.openapi.yaml](contracts/health.openapi.yaml), cliente generado; la CI falla si el contrato y el cliente no coinciden. |
| VII. Bonito y sencillo | Tokens de `docs/diseno.md` en un solo archivo, con claro y oscuro; estados comprobando, listo y sin servidor; textos en `es.json`; movimiento reducido respetado; 44 pt mínimos. |
| VIII. Solo móvil | Sin salida web. La CI compila Android e iOS. |
| IX. No construir antes | Sin Drizzle, autenticación, almacén de fotos, Valkey ni WebSockets: cada uno entra con su spec. |
| X. Reproducible | Versiones fijadas en `mise.toml` y `pnpm-lock.yaml`, imágenes con etiqueta exacta, acciones de GitHub por hash, `docker compose up --wait`. |
| XI. La causa | Nada se reintenta solo para esconder un fallo: la app avisa y quien la usa decide reintentar. |

## Estructura

### Documentación

```text
specs/001-fundacion/
├── spec.md
├── plan.md                        este archivo
├── research.md                    decisiones, alternativas y fuentes
├── data-model.md                  estados de salud (sin tablas)
├── quickstart.md                  instalar, arrancar y ver la app en un móvil (FR-008)
├── contracts/health.openapi.yaml
└── tasks.md                       lo crea /speckit-tasks
```

### Código

```text
apps/
├── api/
│   ├── src/
│   │   ├── main.ts                         arranque: Fastify, prefijo /v1, OpenAPI
│   │   ├── config/env.ts                   variables de entorno validadas con Zod
│   │   └── modules/health/
│   │       ├── domain/health-status.ts     sano solo si todas las sondas lo están
│   │       ├── application/check-health.ts caso de uso y puerto DatabaseProbe
│   │       └── adapters/                   controlador HTTP y sonda de PostgreSQL
│   ├── test/                               integración (Testcontainers) y HTTP de extremo a extremo
│   └── Dockerfile
└── app/
    ├── src/
    │   ├── app/                            rutas: _layout.tsx (tema, fuentes, i18n) e index.tsx
    │   ├── features/welcome/               la bienvenida
    │   ├── features/server-status/         máquina de estados y useServerStatus (10 s)
    │   ├── ui/                             BlobBackground, GlassPanel, Button, Text
    │   ├── i18n/                           configuración y es.json
    │   └── global.css                      importa los tokens
    └── .maestro/                           welcome.yaml y server-down.yaml
packages/
├── design-tokens/theme.css                 tokens de Brisa, claro y oscuro
└── api-client/                             cliente generado desde el contrato
compose.yaml                                proyecto «miradas»: postgres y api
.github/workflows/ci.yml                    check, contenedores, Android, iOS y Maestro
docs/arquitectura.md                        stack, versiones, estructura y por qué
docs/instalacion.md                         guía de FR-008
```

**Decisión de estructura**: `apps/` para lo que se ejecuta y `packages/` para lo que se comparte. En la app, el código
va por funcionalidad (`features/`), con la lógica que se puede probar sin pantalla separada de los componentes. En la
API, un módulo por contexto, hexagonal cuando tiene reglas.

## Riesgos

- **Desenfoque en Android antiguo**: por debajo de Android 12 no hay desenfoque eficiente; se usa el color sólido
  (FR-010).
- **Emulador en la CI**: es lento y a veces falla al arrancar. Se fija la imagen y se mide. Si falla la infraestructura
  y no la app, se arregla la causa (principio XI), no se reintenta a ciegas.
- **iPhone**: Expo Go permite ver la app en un iPhone sin Mac. La compilación de iOS de la CI corre en macOS, gratis por
  ser un repositorio público. Publicar en la App Store seguirá necesitando la cuenta de Apple Developer (spec 009).
- **TypeScript 7**: ya existe, pero `@nestjs/swagger` aún no lo admite. Se sube cuando lo admita, en una pull request
  propia.

## Seguimiento de complejidad

Nada que justificar: no hay excepciones a la constitución.
