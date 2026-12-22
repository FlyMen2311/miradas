# Entrar con Google: crear las credenciales

Lo hace el propietario una vez, gratis, en <https://console.cloud.google.com>. Hacen falta para T046 y T047.

1. Crear un **proyecto nuevo** llamado «Miradas». No vale el de Cuidacola: su nombre saldría en la pantalla de entrar.
2. En «Google Auth Platform», configurar la pantalla de consentimiento: nombre «Miradas», tu correo de soporte, público
   **externo**, y los permisos `openid`, `email` y `profile`. Mientras esté «en pruebas», añadir como usuarios de prueba
   los correos con los que vayas a entrar.
3. En «Clientes», crear tres:

   | Tipo | Datos |
   | --- | --- |
   | Aplicación web | Nombre «Miradas servidor». Sin orígenes ni direcciones de vuelta |
   | Android | Paquete `app.miradas`; huella SHA-1 `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25` |
   | iOS | Identificador `app.miradas` |

4. Pasar al agente los tres **ID de cliente** (acaban en `.apps.googleusercontent.com`; no son secretos). El «secreto de
   cliente» del tipo web no se usa: no hay que copiarlo a ningún sitio.

**Hecho el 2026-12-22**, los tres en el proyecto `262326777418`. Los de web e iOS están en
`apps/app/src/features/auth/google.ts`, `compose.yaml` y `.env.example`; el de iOS, también en `app.json`. El de Android
(`262326777418-r6378asmf01mabbmng5antds5rhevt00.apps.googleusercontent.com`) no va en el código: Google reconoce la app
por su paquete y su huella.

La huella es la de la firma de desarrollo que trae la plantilla de Expo, igual en todos los ordenadores. La app
publicada irá con otra firma: al publicar (009) se crea otro cliente de Android con la huella que dé Google Play.
