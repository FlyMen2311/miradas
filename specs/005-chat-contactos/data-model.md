# Modelo de datos 005

Todo en PostgreSQL. Ninguna tabla guarda lugar.

## Columnas nuevas en `mutual` (el contacto, de la 004)
| Campo | Reglas |
| --- | --- |
| hash_a, hash_b | huella del correo de cada uno; vacías hasta el primer mensaje |
| read_a, read_b | número del último mensaje que ha visto cada uno; vacío si nunca ha abierto la conversación. Solo sube |

## message
| Campo | Reglas |
| --- | --- |
| id | clave, aleatoria; la da el móvil |
| mutual | la pareja; se borra con ella |
| number | correlativo desde 1 dentro de la pareja; único junto a `mutual` |
| sender | una de las dos personas |
| body | texto recortado de 1 a 1.000 caracteres |
| sent_at | cuándo lo guardó el servidor |

## ended_chat (conversación terminada)
| Campo | Reglas |
| --- | --- |
| id | clave, aleatoria |
| keeper | quien se queda y puede denunciar; se borra con su cuenta |
| person, person_hash | quien la terminó: identificador, sin enlazar con la cuenta, y huella |
| name | el nombre que tenía al terminarla |
| messages | los últimos 50: quién escribió cada uno, el texto y cuándo |
| ends_at | 7 días después |

Nunca se enseñan los mensajes. Si la pareja no tenía ninguno, no se crea la fila.

## apart
| Campo | Reglas |
| --- | --- |
| person_a, person_b | pareja ordenada, clave; se borra con cualquiera de los dos |
| until | 30 días después de deshacer el contacto |

## Columna nueva en `report`
| Campo | Reglas |
| --- | --- |
| messages | los últimos 50, como en `ended_chat`; vacía si no había. La limpieza la vacía 1 año después de la denuncia, o antes si la denuncia se borra |

## Finales de una conversación
| Vía | Copia para quien se queda | Además |
| --- | --- | --- |
| Deshacer | sí | `apart` 30 días; borra las miradas entre los dos |
| Bloquear | sí | el bloqueo |
| Denunciar | sí, para la persona denunciada | la denuncia con sus mensajes y el bloqueo |
| Borrar la cuenta | sí, para la otra persona | se borran las copias que guardaba quien se va |

En las cuatro se borran la pareja y sus mensajes en la misma operación.

## Qué cambia en lo que ya hay
| Acción | Qué hace además |
| --- | --- |
| `canMeet` | No, si la pareja está en `apart` y no ha pasado la fecha |
| Resumen de «Miradas» | Cuenta también las conversaciones con mensajes sin leer |
| Disparador del bloqueo (004) | Llama a `end_contact` en vez de borrar la pareja sin más |
| Borrar la cuenta, en la app y en la web | El texto dice que lo hablado se guarda oculto 7 días |
