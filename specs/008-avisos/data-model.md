# Modelo de datos 008

Tres tablas nuevas y dos columnas. Nada guarda nombres, textos ni lugares.

## `phone`: móvil que recibe avisos

| Campo | Tipo | Regla |
| --- | --- | --- |
| `session_id` | texto, clave | De `session`; se borra con ella: cerrar sesión, caducar o borrar la cuenta (FR-012) |
| `platform` | `android` o `ios` | |
| `token` | texto, único | 1 a 4096 caracteres. Si otra sesión lo registra, pasa a ella: un móvil avisa a una sola cuenta |
| `updated_at` | fecha | |

## `notice_setting`: qué quiere cada persona

| Campo | Tipo | Regla |
| --- | --- | --- |
| `person` | texto, clave | Se borra con la cuenta. Sin fila, todo encendido |
| `looks`, `messages`, `coincidences` | sí o no | «Miradas» incluye las mutuas y la segunda oportunidad (FR-011) |

## `notice`: aviso pendiente

| Campo | Tipo | Regla |
| --- | --- | --- |
| `person` | texto | Clave con `kind` y `about`. Se borra con la cuenta |
| `kind` | `look`, `mutual`, `again`, `message`, `coincidence`, `account` | |
| `about` | texto | La mirada o la conversación; vacío en `coincidence` y `account`: uno por persona (FR-008) |
| `due_at` | fecha | Desde cuándo puede salir |
| `expires_at` | fecha | Cuándo deja de tener sentido: la vida de lo que anuncia |
| `tries` | número | Para esperar más tras cada fallo pasajero |

**Vida**: se crea con lo que anuncia → al tocarle se comprueba → sale, se pospone o se borra. Nunca queda después de enviarse ni de
caducar.

## Columnas en `coincidence`

`known_a` y `known_b`, sí o no, al principio no: si cada persona ya la ha visto en «Cerca» o ha recibido el aviso.

## Qué se comprueba al salir

| Aviso | Sale si |
| --- | --- |
| `look` | La mirada ha llegado, sigue por responder y se pueden ver |
| `mutual`, `again` | La pareja sigue, la persona no la ha abierto y se pueden ver |
| `message` | Hay un mensaje de la otra persona sin leer y la conversación sigue |
| `coincidence` | Hay alguna sin ver, vigente, con alguien con quien ya no está, y hace una hora del anterior |
| `account` | Hay una medida, una respuesta o una foto decidida sin leer, o faltan 2 días para demostrar la edad |

En todos menos `account`: la persona no está oculta ni suspendida y tiene ese tipo encendido.
