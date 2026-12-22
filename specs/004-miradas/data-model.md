# Modelo de datos 004

## En PostgreSQL
Ninguna tabla guarda lugar.

### look
| Campo | Reglas |
| --- | --- |
| id | clave, aleatoria; nueva en cada mirada |
| sender, recipient | usuarios distintos; únicos juntos; se borra con cualquiera de los dos |
| sent_at | cuándo se envió |
| arrives_at | cuándo llega: al enviarla, o 15 minutos sin estar juntos, y como tarde `sent_at` más 24 horas. Vacío si está cerrada |
| passed | la han dejado pasar, o quien la recibe había quitado a quien mira |

| Estado | Condición |
| --- | --- |
| Pendiente para quien mira | `arrives_at` no vacío y menos de 4 días desde `sent_at` |
| Pendiente para quien recibe | `arrives_at` ya pasado hace menos de 3 días, no `passed`, y quien la envió no ha dejado pasar una de quien la recibe |
| Cerrada | `arrives_at` vacío: aceptada, caducada o de quien ha tocado «Desaparecer de Cerca» |

Cerrada o no, mientras no pasen 30 días desde `sent_at` no se puede volver a mirar a esa persona. Una mirada nueva reutiliza la
fila. La limpieza de cada hora cierra las de más de 4 días y borra las de más de 30.

### look_spent
| Campo | Reglas |
| --- | --- |
| id | clave |
| person | quien la gastó; se borra con su cuenta |
| spent_at | cuándo; la fila deja de contar a las 24 horas y la limpieza la borra |

Como mucho 5 en 24 horas por persona. No dice a quién.

### mutual («Os habéis mirado»)
| Campo | Reglas |
| --- | --- |
| id | clave, aleatoria |
| person_a, person_b | usuarios distintos, `person_a < person_b`, pareja única; se borra con cualquiera de los dos |
| seen_a, seen_b | si cada uno ha visto ya la pantalla |

Un disparador al insertar en `block` borra `look` y `mutual` entre esas dos personas.

## Qué cambia en lo que ya hay
| Acción | Qué hace además |
| --- | --- |
| «Cerca» | No enseña a quien ya está en `mutual`; dice a quién he mirado hace menos de 30 días |
| Quitar | Marca `passed` la mirada pendiente de esa persona, salvo que quien quita ya la haya mirado; deshacer la recupera |
| Mirar | Quita `passed` de la mirada de esa persona: mirarla dice más que haberla dejado pasar |
| Dejar pasar | Quita también de «Cerca» a esa persona, como «Quitar»; deshacer lo devuelve |
| «Desaparecer de Cerca» | Cierra las enviadas y marca `passed` las recibidas, para que quien las envió no lo note. `mutual` no cambia |

## Paso a «Os habéis mirado»
- Al aceptar una mirada pendiente.
- Al llegar la segunda de dos miradas cruzadas, si ninguna está `passed` y las dos se enviaron hace menos de 4 días. Lo hace el envío, si es «Ahora»,
  o la tarea de cada minuto.

En ambos casos se cierran las dos miradas en la misma operación. Quien acepta queda como que ya lo ha visto.
