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
docker compose up --build --wait     # PostgreSQL y la API (proyecto «miradas»)
curl http://127.0.0.1:3100/v1/health # {"status":"ok","checks":{"database":"ok"}}
```

Funciona con Cuidacola arrancada a la vez: Miradas usa los puertos 5442 (PostgreSQL), 3100 (API) y 8091 (Metro).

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

PostgreSQL no sale nunca de `127.0.0.1`.

## Comprobar las historias de la 001

1. **Abrir la app**: se ven el nombre, la frase y los botones «Crear cuenta» y «Ya tengo cuenta». Al tocar uno, sale que
   aún no está disponible. Cambia el móvil a modo oscuro: la app cambia sola.
2. **Servidor caído**: `docker compose stop api` y abre la app: aparece el aviso con «Reintentar».
   `docker compose start api` y reintenta: el aviso desaparece.
3. **Una orden**: los pasos de «Arrancar».
4. **CI**: abre una pull request y mira que todas las comprobaciones salen en verde.

## Órdenes útiles

| Orden | Qué hace |
| --- | --- |
| `pnpm check` | Lo mismo que la CI: formato, specs, tipos, arquitectura, pruebas y compilación |
| `pnpm format` | Formatea y ordena los imports |
| `pnpm api:generate` | Regenera `apps/api/openapi.json` y el cliente de `packages/api-client` tras cambiar la API |
| `docker compose down` | Para todo; con `--volumes` borra también los datos |
