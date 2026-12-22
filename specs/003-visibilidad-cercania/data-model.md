# Modelo de datos 003

## En Valkey (sin disco; todo caduca)
| Clave | Contenido | Caduca |
| --- | --- | --- |
| `visible:{user}` | `visibility_id` aleatorio | al acabar el tiempo elegido |
| `geo` | posición de cada persona visible | se retira a los 2 minutos sin noticias; la clave entera, a los 15 minutos |
| `seen` | hora de la última posición de cada persona | igual que `geo` |
| `sent:{user}` | cuándo llegó su última posición, para no admitir otra antes de 10 segundos | 10 segundos |
| `jumped:{user}` | que su última posición fue un salto imposible | 10 minutos, o con la siguiente buena |
| `together:{a}:{b}` | desde cuándo están juntas y la última vez que se vieron juntas | 3 minutos sin verse juntas |
| `pairs:{user}` | con quién tiene un rato empezado, para borrarlo al ocultarse | 15 minutos |
| `distrust:{user}` | posición simulada, o dos saltos imposibles seguidos | 10 minutos |

Ocultarse borra en el momento todas las de esa persona, salvo `distrust`: si no, bastaría con ocultarse y volver. No dice dónde
estuvo. Una tarea cada minuto retira las posiciones viejas de `geo` y `seen`.

## En PostgreSQL
Ninguna tabla guarda lugar.

### coincidence
| Campo | Reglas |
| --- | --- |
| id | clave, aleatoria |
| person_a, person_b | usuarios distintos, `person_a < person_b`, pareja única; se borra con cualquiera de los dos |
| expires_at | 24 horas desde la última vez que se completó |

### dismissal («Quitar»)
| Campo | Reglas |
| --- | --- |
| viewer, person | clave conjunta; se borra con cualquiera de los dos |
| until | 24 horas desde que se quitó; la fila se borra 24 horas después |

Se ve una coincidencia si se completó (`expires_at` menos 24 horas) después de `until`, o si no hay fila.

### block
| Campo | Reglas |
| --- | --- |
| id | clave |
| blocker | usuario; se borra con él |
| blocked | usuario; queda vacío si borra su cuenta. Único con `blocker` |
| blocked_hash | huella del correo, obligatoria |
| expires_at | vacío mientras exista la cuenta bloqueada; 1 año al borrarse; se vacía otra vez si vuelve |

### report
| Campo | Reglas |
| --- | --- |
| id, created_at | clave y fecha |
| reporter | usuario; queda vacío si borra su cuenta |
| reported | usuario; queda vacío si borra su cuenta |
| reported_hash | huella del correo, obligatoria |
| reason | `underage`, `impersonation`, `harassment`, `photo` u `other` |
| text | opcional, hasta 500 caracteres |
| expires_at | como en `block` |

Lo caducado deja de contar al momento en cada consulta y se borra cada hora.

## En el móvil
Mientras se es visible, solo en memoria: sesión, fin, «Voy de viaje» y punto de partida. Se borran al terminar.
Guardado: solo `visibility_id`, para saber al abrir la app si la visibilidad que dice el servidor es de este móvil, su fin y
por qué terminó, para explicarlo. Nunca una posición.

## Estados de la visibilidad
Oculto → visible (a mano) → oculto (a mano, por tiempo, por alejarse, por cerrar sesión, por borrar la cuenta o por hacerse
visible en otro móvil). Nunca pasa a visible sola.
