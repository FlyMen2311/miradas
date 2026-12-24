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

Hecho el 2026-12-22: siete ramas de prueba, cada una con un fallo provocado, en PR borrador contra
`feat/001-fundacion` (#5 a #11), cerradas sin fusionar y con las ramas borradas. Antes se comprobó en local que cada
fallo hace saltar su comprobación.

| PR | Fallo provocado | Trabajo que falla | Lo que dice la CI |
| --- | --- | --- | --- |
| #5 | Formato roto en `scripts/check-specs.mjs` | `check` (`pnpm lint`) | `Formatter would have printed the following content` |
| #6 | Un `string` asignado a un `number` en el dominio | `check` (`pnpm typecheck`); también `stack` | `error TS2322` |
| #7 | El dominio importa `pg` | `check` (`pnpm arch`) | `error domain-imports-only-domain … 1 dependency violations` |
| #8 | Un test con el resultado esperado cambiado | `check` (`pnpm test`) | `AssertionError … fail 1` |
| #9 | Una clave privada falsa en `docs/` | `check` (gitleaks) | gitleaks encuentra el secreto |
| #10 | Un campo nuevo en la API sin regenerar el contrato | `contract`; también `check` (`openapi.test.ts`) | el contrato y el cliente regenerados no coinciden con los confirmados |
| #11 | Una PR `feat` con código y sin spec en la descripción | `spec` | `Start a line of the description with "Spec NNN"…` |

Resultado: pasa. Cada fallo rompe su trabajo.

Hallazgos:

- La #11 también falló en gitleaks por el secreto falso de la #9: la CI descarga todas las ramas y gitleaks las leía
  todas, así que una rama con un secreto rompía todas las PR. Corregido: gitleaks solo lee la historia del commit que se
  prueba (`--log-opts=HEAD`), comprobado en local en las dos direcciones.
- En la #10, `android` falló porque Gradle no pudo descargar el plugin `foojay-resolver-convention` (red de la CI, nada
  que ver con el cambio). Si se repite, cachear o fijar el repositorio de plugins.
- La clave falsa de la #9 sigue en la historia de la PR cerrada; no es un secreto real.

## T044: rendimiento en un Android de gama media (SC-002, SC-005)

Pendiente.

## T045: SC-001, de una copia limpia a la API en marcha

- **Fecha**: 2026-12-24. **Resultado**: cumple, muy por debajo de 10 minutos.
- Copia de GitHub en este ordenador, sin paquetes guardados y construyendo la API desde cero: 87 s hasta `{"status":"ok"}`.
  mise ya tenía las herramientas y Docker las imágenes base.
- Máquina limpia de la CI (trabajo `stack`), con las imágenes base por descargar: 80 s de `docker compose up --build --wait`.
- Sin medir: la descarga de las herramientas de mise (1,1 GB), que no hacen falta para arrancar el servidor.
