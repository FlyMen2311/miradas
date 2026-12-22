# Cómo comprobar la 003

## Preparar
- Lo de `docs/instalacion.md`. `docker compose up --wait` arranca además Valkey.
- Una compilación de desarrollo en el móvil: Expo Go no permite la ubicación en segundo plano.
- Dos cuentas completas que encajen, en dos móviles. Con uno solo, la segunda persona es el script de las pruebas.

## Comprobaciones
| Qué | Cómo | Se espera |
| --- | --- | --- |
| Hacerse visible | Tocar, elegir 30 minutos | Cuenta atrás, indicador fuera de la app; 3 toques como máximo |
| Permiso | Primera vez, y negándolo | Explicación antes del aviso del sistema; oculto y con botón a los ajustes |
| Bloqueado | Visible y con el móvil bloqueado 10 minutos | Sigue enviando |
| Ocultarse | Tocar «Ocultarme» y mirar Valkey | Ninguna clave de esa persona en 5 segundos |
| Caducar | Apagar el móvil estando visible | Oculto al acabar el tiempo; sin posición a los 15 minutos |
| Alejarse | Andar más de 300 m, sin y con «Voy de viaje» | Oculto y explicado; con la marca, visible |
| Coincidir | Los dos móviles juntos 10 minutos | Los dos se ven en «Cerca» |
| Solo cruzarse | Cruzarse sin parar | Nadie aparece |
| No encajar | Cambiar a quién busca uno | Desaparecen los dos, sin explicación |
| Posición falsa | App de ubicación simulada | No coincide |
| Quitar | Quitar y deshacer | Solo cambia para quien lo hace |
| Bloquear | Bloquear y volver a coincidir | Ninguno ve al otro |
| Denunciar | Con motivo y texto; también tras desaparecer el otro | Guardada y bloqueado |
| Volver con otra cuenta | El bloqueado borra la cuenta y se registra con el mismo correo | El bloqueo sigue |
| Batería | 1 hora visible en un móvil de gama media | Menos del 5 % |

Automático: `pnpm check`, la prueba de carga (`node apps/api/test/load.mjs`) y la CI (visibilidad, coincidencia, «Cerca» y bloqueo en el emulador).
