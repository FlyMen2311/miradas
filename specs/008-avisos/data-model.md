# Modelo de datos 008

Tres tablas nuevas. Nada guarda nombres, textos ni lugares.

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
| `coincidence_told_at` | fecha o nada | Último aviso de coincidencia: el siguiente espera una hora (D5) |

## `notice`: aviso pendiente o enseñado

| Campo | Tipo | Regla |
| --- | --- | --- |
| `person` | texto | Clave con `kind` y `about`. Se borra con la cuenta |
| `kind` | `look`, `mutual`, `again`, `message`, `coincidence`, `account` | |
| `about` | texto | La mirada, la conversación o la coincidencia; vacío en `account`. Al salir uno de coincidencia, cuenta por todas (FR-008) |
| `due_at` | fecha o nada | Desde cuándo puede salir. Vacía cuando ya ha salido |
| `expires_at` | fecha | Cuándo deja de tener sentido: la vida de lo que anuncia |
| `tries` | número | Para esperar más tras cada fallo pasajero |

**Vida**: se crea con lo que anuncia → al tocarle se comprueba → sale, se pospone o se borra. El que ha salido queda anotado hasta
que la persona lo ve en la app, para retirarlo de sus otros móviles, o hasta que caduca. Verlo antes en la app también lo borra: por
eso no se avisa de una coincidencia ya vista en «Cerca».

## Qué se comprueba al salir

| Aviso | Sale si |
| --- | --- |
| `look` | La mirada ha llegado, sigue por responder y se pueden ver |
| `mutual`, `again` | La pareja sigue, la persona no la ha abierto y se pueden ver |
| `message` | Hay un mensaje de la otra persona sin leer y la conversación sigue |
| `coincidence` | Sigue sin ver y vigente, ya no están juntos, se pueden ver y hace una hora del anterior |
| `account` | Hay una medida, una respuesta o una foto decidida sin leer, o faltan 2 días para demostrar la edad |

En todos menos `account`: la persona no está oculta ni suspendida y tiene ese tipo encendido.
