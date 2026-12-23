# Instalación

Cómo instalar Miradas, arrancar el servidor y ver la app en un móvil de verdad (FR-008). Desde una copia limpia, en menos
de 10 minutos (SC-001).

## Qué hace falta

- [mise](https://mise.jdx.dev), que instala Node, pnpm y el resto de herramientas con las versiones de `mise.toml`.
- Docker con Docker Compose.
- Para ver la app: Expo Go en el móvil (Android o iPhone), o Android Studio con un emulador.

Si usas también nvm u otro gestor de Node, mise tiene que ir delante en el `PATH`: comprueba que `node --version` dice
la versión de `mise.toml` dentro de la carpeta del proyecto.

## Arrancar

```sh
mise install                         # herramientas con sus versiones fijadas
pnpm install
pnpm exec lefthook install           # comprobaciones antes de cada commit
docker compose up --build --wait     # base de datos, fotos, buzón y API
curl http://127.0.0.1:3100/v1/health # {"status":"ok","checks":{"database":"ok"}}
```

Funciona con Cuidacola arrancada a la vez: Miradas usa los puertos 5442 (PostgreSQL), 6389 (Valkey), 3100 (API), 8091 (Metro),
9010 (fotos), 1035 y 8035 (buzón de pruebas).

Ningún correo sale del ordenador: los códigos para entrar o borrar la cuenta se leen en <http://127.0.0.1:8035>.

Para trabajar en la API sin contenedor, con PostgreSQL ya arrancado por Compose:

```sh
cp .env.example .env
pnpm --filter @miradas/api dev
```

## Ver la app

La app busca el servidor en `EXPO_PUBLIC_API_URL`, que se fija al arrancar Metro.

- **Emulador Android**:

  ```sh
  EXPO_PUBLIC_API_URL=http://10.0.2.2:3100 pnpm --filter @miradas/app android
  ```

- **Móvil real** (Android o iPhone, en la misma red wifi que el ordenador):
  1. Publica la API en la red: `MIRADAS_API_BIND=0.0.0.0 docker compose up --wait`.
  2. Busca la IP del ordenador en la red (por ejemplo `192.168.1.20`) y arranca Metro:

     ```sh
     EXPO_PUBLIC_API_URL=http://192.168.1.20:3100 pnpm --filter @miradas/app start
     ```

  3. Escanea el código QR con Expo Go (en el iPhone, con la cámara).
  4. Al terminar, vuelve a cerrar la API a la red: `docker compose up --wait` (sin `MIRADAS_API_BIND`).

**Expo Go no tiene el módulo de Google**: allí solo se ofrece el código por correo. Para probar «Continuar con Google» hace
falta la compilación de desarrollo, con el móvil Android conectado por USB, y que tu cuenta sea usuario de prueba del
proyecto de Google Cloud (`specs/002-identidad-perfil/google.md`):

```sh
EXPO_PUBLIC_API_URL=http://192.168.1.20:3100 pnpm --filter @miradas/app exec expo run:android --device
```

**Los avisos con la app cerrada** también necesitan una compilación propia, con el archivo de Firebase, que no está en el
repositorio (`specs/008-avisos/firebase.md`). Sin él la app compila y funciona, y no llega ninguno:

```sh
GOOGLE_SERVICES_FILE=/ruta/google-services.json EXPO_PUBLIC_API_URL=http://192.168.1.20:3100 \
  pnpm --filter @miradas/app exec expo run:android --device
```

El servidor necesita además `FCM_SERVICE_ACCOUNT` en `.env`. Para ver a dónde lleva un aviso sin Firebase, se abre la app con lo
que trae Google al tocarlo:

```sh
adb shell am start -n app.miradas/.MainActivity --es google.message_id prueba --es kind coincidence
```

PostgreSQL no sale nunca de `127.0.0.1`.

## Comprobar las historias de la 001

1. **Abrir la app**: se ven el nombre, la frase y los botones «Crear cuenta» y «Ya tengo cuenta». Cambia el móvil a modo oscuro: la app cambia sola.
2. **Servidor caído**: `docker compose stop api` y abre la app: aparece el aviso con «Reintentar».
   `docker compose start api` y reintenta: el aviso desaparece.
3. **Una orden**: los pasos de «Arrancar».
4. **CI**: abre una pull request y mira que todas las comprobaciones salen en verde.

Las de la 002 están en `specs/002-identidad-perfil/quickstart.md` y las de la 003, en
`specs/003-visibilidad-cercania/quickstart.md`. La ubicación en segundo plano no funciona en Expo Go: hace falta una
compilación propia.

## Órdenes útiles

| Orden | Qué hace |
| --- | --- |
| `pnpm check` | Lo mismo que la CI: formato, specs, tipos, arquitectura, pruebas y compilación |
| `node apps/api/test/load.mjs` | Prueba de carga contra la pila local, un minuto y medio; crea personas `load-…` y las borra |
| `pnpm --filter @miradas/api models` | Descarga los modelos que comprueban las fotos (190 MB). Hace falta una vez para `pnpm check`; la imagen de Docker ya los trae |
| `pnpm --filter @miradas/api measure-filter <carpeta>` | Mide el acierto del filtro con fotos propias; solo escribe porcentajes |
| `docker compose exec api node dist/modules/moderation/moderator.js add <correo>` | Deja moderar a esa cuenta y enseña una sola vez el secreto de su aplicación de autenticación; con `remove`, se lo quita |
| `pnpm format` | Formatea y ordena los imports |
| `pnpm api:generate` | Regenera `apps/api/openapi.json` y el cliente de `packages/api-client` tras cambiar la API |
| `docker compose down` | Para todo; con `--volumes` borra también los datos |
