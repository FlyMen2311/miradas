# Modelo de datos 006

En PostgreSQL. Las reglas de negocio están en `domain/mark.ts`; aquí, lo que se guarda y quién lo borra.

## `mark`: una marca

| Campo | Tipo | Regla |
| --- | --- | --- |
| `id` | uuid | Único. Lo usa la app para quitarla; no dice nada de la otra persona |
| `marker` | persona | Quien marca. Se borra con su cuenta |
| `person` | persona | A quien marca. Se borra con su cuenta. Distinta de `marker` |
| `expires_at` | fecha | 90 días después de marcar |

Clave: (`marker`, `person`). Índices por `person` y por `expires_at`. Máximo 20 vivas por `marker`, comprobado al escribir (D5).
Volver a marcar a la misma persona no cambia nada.

## `reunion`: se han vuelto a cruzar y falta avisar

| Campo | Tipo | Regla |
| --- | --- | --- |
| `person_a`, `person_b` | persona | Las dos, en orden. Clave. Se borra con cualquiera de las dos cuentas |
| `arrives_at` | fecha | 15 minutos después de la última vez que se les vio juntos |
| `latest_at` | fecha | 24 horas después de crearla: llega entonces aunque sigan juntos |

Existe como mucho 24 horas. Ninguna ruta la devuelve.

## `mutual`: columna nueva

| Campo | Tipo | Regla |
| --- | --- | --- |
| `again` | sí o no | Viene de una segunda oportunidad. Por defecto, no |

## Quién borra qué

| Qué pasa | Qué se borra |
| --- | --- |
| Apagar la segunda oportunidad | Todas las marcas de esa persona |
| «Quitar» de «Cerca» | La marca de quien quita |
| Bloquear o denunciar | Las marcas en los dos sentidos |
| Se forma una pareja, por mirarse o por el aviso | Las marcas en los dos sentidos |
| Se borra una marca, por lo que sea | La `reunion` de esos dos |
| Pasan 90 días | La marca, en la limpieza de cada hora, salvo que haya una `reunion` pendiente |
| Se borra una cuenta | Todo lo suyo, en cascada |

## Pasos

```text
marcar ─▶ marca ──(la otra también, y vuelven a coincidir)──▶ reunion ──(15 min separados o 24 h)──▶ mutual con again
             │                                                   │
             └─ quitar, apagar, bloquear o 90 días ─▶ nada        └─ falta una marca o ya no encajan ─▶ nada
```
