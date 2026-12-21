# Comprobaciones a mano 001

## T030: Miradas y Cuidacola a la vez (historia 3)

- **Fecha**: 2026-12-21. **Resultado**: pasa.
- Cuidacola en marcha en el mismo ordenador (PostgreSQL en 5432, API en 3000, web en 8080).
- `docker compose up --build --wait`: `postgres` y `api` sanos; `curl http://127.0.0.1:3100/v1/health` da 200 y
  `{"status":"ok","checks":{"database":"ok"}}`, y Cuidacola sigue respondiendo en el 3000.
- Con `docker compose stop postgres`: 503 y `{"status":"unavailable","checks":{"database":"down"}}`; al arrancarlo de
  nuevo, 200 otra vez. La API corre con el usuario `node`, sin privilegios.

## T020: la bienvenida en un Android y en un iPhone (historia 1)

Pendiente: la hace el propietario con Expo Go.

## T042: cada comprobación de la CI rompe su trabajo (SC-004)

Pendiente.

## T044: rendimiento en un Android de gama media (SC-002, SC-005)

Pendiente.

## T045: SC-001, de una copia limpia a la API en marcha

- **Fecha**: 2026-12-21. **Resultado**: parcial.
- Clon nuevo de la rama, pasos de «Arrancar» de `docs/instalacion.md`: 85 s hasta `{"status":"ok"}`.
- Con cachés: mise ya tenía las herramientas, pnpm su almacén y Docker las imágenes base. Falta medirlo en un ordenador
  sin nada instalado.
