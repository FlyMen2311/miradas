# Guía rápida 001

Cómo comprobar a mano que la 001 funciona. Al implementarla, esta guía pasa a `docs/instalacion.md` (FR-008).

## Qué hace falta

- [mise](https://mise.jdx.dev), que instala Node, pnpm y el resto de herramientas con las versiones de `mise.toml`.
- Docker con Docker Compose.
- Para ver la app: Expo Go en el móvil (Android o iPhone), o Android Studio con un emulador.

## Arrancar

```sh
mise install          # herramientas con sus versiones fijadas
pnpm install
docker compose up --build --wait     # PostgreSQL y la API (proyecto «miradas»)
curl http://127.0.0.1:3100/v1/health # {"status":"ok","checks":{"database":"ok"}}
```

Con Cuidacola arrancada a la vez, las dos funcionan (puertos 5442, 3100 y 8091).

## Ver la app

- **Emulador Android**: `pnpm --filter app android`. La app usa `http://10.0.2.2:3100`.
- **Móvil real** (Android o iPhone, misma red wifi que el ordenador):
  1. `MIRADAS_API_BIND=0.0.0.0 docker compose up --wait`, para que el móvil llegue a la API.
  2. `EXPO_PUBLIC_API_URL=http://<IP del ordenador>:3100 pnpm --filter app start`.
  3. Escanear el código QR con Expo Go (en iPhone, con la cámara).

## Comprobar las historias

1. **Abrir la app**: se ven el nombre, la frase y los botones «Crear cuenta» y «Ya tengo cuenta». Al tocar uno, sale que
   aún no está disponible. Cambiar el móvil a modo oscuro: la app cambia sola.
2. **Servidor caído**: `docker compose stop api` y abrir la app: aparece el aviso con «Reintentar».
   `docker compose start api` y reintentar: el aviso desaparece.
3. **Una orden**: desde una copia limpia, los pasos de «Arrancar» en menos de 10 minutos (SC-001).
4. **CI**: abrir una pull request y ver todas las comprobaciones en verde.
