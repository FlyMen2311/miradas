# Plan 002: Identidad y perfil

**Rama**: `002-identidad-perfil` | **Fecha**: 2026-12-22 | **Spec**: [spec.md](spec.md)

Estado: borrador, pendiente de aprobación del propietario.

## Resumen

La API gana cuentas con Better Auth (Google, Apple y código por correo), el perfil con sus preguntas, la foto y el
borrado. La app gana las pantallas de entrar, registro y perfil. Las primeras tablas van en PostgreSQL con Drizzle, las
fotos en un almacén S3 y el correo sale por SMTP (en local, a un buzón de pruebas). Los porqués están en
[research.md](research.md), los datos en [data-model.md](data-model.md) y la API propia en
[contracts/me.openapi.yaml](contracts/me.openapi.yaml).

## Contexto técnico

- **Lenguaje y base**: los de la 001.
- **Cuentas**: `better-auth` 1.7 con `@better-auth/expo` y el código por correo (`emailOTP`), montado en Fastify en
  `/v1/auth/*`.
- **Datos**: `drizzle-orm` 0.45 y `drizzle-kit` 0.31 sobre PostgreSQL 18; migraciones en el repositorio.
- **Fotos**: `sharp` para validar y limpiar; `@fastify/multipart` para subir; RustFS 1.1.0 como almacén S3, con
  `@aws-sdk/client-s3`. La foto se sirve a través de la API, nunca con un enlace público.
- **Correo**: `nodemailer` por SMTP; Mailpit 1.35.1 en local y en la CI.
- **App**: `expo-secure-store` (sesión), `expo-apple-authentication`, `react-native-nitro-google-signin` (con
  `react-native-nitro-modules`), `expo-image-picker` y `expo-image-manipulator`.
- **Pruebas**: Vitest, Testcontainers (PostgreSQL, RustFS y Mailpit reales), Maestro (registro por correo y borrado).
- **Rendimiento y escala**: registro completo en menos de 3 minutos (SC-001); foto de 10 MB como máximo, guardada a
  1600 píxeles de lado mayor; sin colas ni caché.
- **Restricciones**: permisos nuevos solo de cámara (y fotos en iOS); ningún dato personal en registros ni en
  direcciones (FR-012).

## Comprobación de la constitución

| Principio | Cómo se cumple |
| --- | --- |
| I. La spec va primero | Spec aprobada el 2026-12-22. Este plan y sus tareas entran en `main` antes que el código. |
| II. Seguridad | Mayores de 18 comprobado en el servidor; nada de una persona se muestra a otra en esta spec. |
| III. Privacidad | Consentimiento con fecha; foto sin metadatos; autorización en cada recurso; huella con clave para los menores; borrado real. |
| IV. Hexagonal | `profile` (edad, consentimiento, registro completo) y `account` (borrado, plazos) con dominio y puertos. |
| V. Pruebas | Reglas con test antes; integración con servicios reales; cada regla de seguridad, un test que falla si se rompe. |
| VI. Contratos | `/v1` aditivo; OpenAPI de la spec para `/v1/me*`. Excepción abajo para `/v1/auth/*`. |
| VII. Bonito y sencillo | Una pregunta por pantalla; tokens de Brisa; estados de cargando, vacío, error y éxito. |
| VIII. Solo móvil | La página de borrado es la única web, pedida por las tiendas. |
| IX. No construir antes | Sin colas ni caché; las limpiezas son una tarea diaria dentro de la API. |
| X. Reproducible | Versiones fijadas; `compose.yaml` añade RustFS y Mailpit. |
| XI. Causa | Sin cambios. |

## Estructura

```text
apps/api/
  drizzle/                      migraciones SQL
  src/db/                       esquema y conexión
  src/modules/identity/         Better Auth: proveedores, códigos, límites, bloqueo por edad, correo
  src/modules/profile/          domain/ application/ adapters/: nombre, edad, preferencias, consentimiento, foto
  src/modules/account/          domain/ application/ adapters/: borrado, limpiezas diarias, página web
apps/app/src/
  app/                          rutas: bienvenida, entrar, registro/*, perfil
  features/{auth,register,profile}/
packages/api-client/            cliente generado de /v1/me*
```

Quién puede leer un perfil se decide en un solo sitio (`profile/application`): en esta spec, solo su dueño.

## Fases

1. Base: tablas y migraciones, RustFS y Mailpit en `compose.yaml`.
2. Cuentas por correo, de punta a punta (P1; no necesita cuentas externas).
3. Edad y preguntas del registro.
4. Foto.
5. Cerrar sesión y borrado (app, web y limpiezas diarias).
6. Google y Apple (necesitan las cuentas de abajo).

## Lo que hace falta del propietario

| Para | Hace falta | Sin ello |
| --- | --- | --- |
| Google en Android e iPhone | Proyecto de Google Cloud (gratis) con sus clientes OAuth | La fase 6 no se puede probar |
| Apple en iPhone | Cuenta de Apple Developer (de pago, anual) | Igual |
| Apple en Android, correo real, página de borrado pública | Dominio `miradas.app` y un servidor público con HTTPS | Ver abajo |

**Decisión pendiente.** Apple en Android solo funciona por web, y Apple exige un dominio con HTTPS. Ese servidor es de
la spec 009. El plan mantiene lo que dice la spec (las tres formas en los dos sistemas) y deja esa única tarea
bloqueada hasta que haya servidor. La alternativa es enmendar la spec: Apple solo en iPhone en la 002.

## Complejidad justificada

| Excepción | Por qué | Alternativa descartada |
| --- | --- | --- |
| `/v1/auth/*` no está en nuestro OpenAPI ni en `packages/api-client` | Sus rutas y su cliente son de Better Auth, con la versión fijada | Describirlas a mano: se desincroniza en cada actualización |
| Google y Apple no funcionan en Expo Go | Necesitan código nativo | Flujo por navegador: Google no acepta la dirección local de un móvil; exige servidor público |

Los módulos nativos se cargan solo si existen: en Expo Go se sigue pudiendo entrar con correo.
