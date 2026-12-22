# Modelo de datos 002

## De Better Auth (sus columnas; se generan con su herramienta)
`user`, `session` (caduca a los 90 días; se alarga al usarse, como mucho una vez al día), `account` (formas de entrar),
`verification` (códigos) y `rate_limit`.

A `user` se le añaden `completed_at` (primera vez que terminó el registro), `last_seen_at` e `inactivity_warned_at`. `name` queda vacío: el nombre está en el perfil.

## Propias

Mientras el registro está a medias, `profile.name`, `profile.gender` y `profile.birth_date` pueden estar vacíos; las reglas de
abajo se aplican a lo que se guarda, y sin los tres la cuenta no está completa.

### profile (una por usuario)
| Campo | Reglas |
| --- | --- |
| user_id | clave; se borra con el usuario |
| name | 1 a 30 caracteres, sin espacios al principio ni al final |
| birth_date | 18 años o más; no se puede cambiar |
| gender | `woman`, `man` o `non_binary` |
| second_chance | falso de partida |

### preference (una por usuario)
| Campo | Reglas |
| --- | --- |
| user_id | clave; se borra con el usuario |
| seeks | una o más de `woman`, `man`, `non_binary`; vacío solo si se retiró el consentimiento |
| consent_at, consent_version | obligatorios si `seeks` tiene valor; se vacían juntos |
| age_min, age_max | 18 ≤ mínimo ≤ máximo ≤ 99 |

### photo (una por usuario)
`user_id` (clave), `object_key` (aleatorio, sin datos de la persona), `width`, `height`, `bytes`, `created_at`.

### apple_token
`user_id` (clave), `refresh_token` cifrado.

### pending_apple_revocation
`refresh_token` cifrado (clave). Un disparador lo anota al borrar `apple_token`, y se vacía al revocarlo en
Apple. No al cambiarlo por otro: Apple retira el permiso entero de la persona, no un solo token.

### blocked_identity
`hash` (clave), `expires_at`. Sin relación con ningún usuario.

### pending_object_deletion
`object_key` (clave), `created_at`. Se anota en la misma transacción que borra la foto y se vacía al borrar el objeto.

## Estados de una cuenta

```text
creada (sin terminar) ──todo respondido y con foto──▶ completa
creada ──menor de 18──▶ borrada + bloqueo 1 año
creada ──7 días──▶ borrada
completa ──2 años sin entrar (aviso 30 días antes)──▶ borrada
cualquiera ──la persona borra──▶ borrada
```

«Completa» se calcula (nombre, fecha, género, preferencias con consentimiento, edades y foto); no se guarda aparte.
Retirar el consentimiento la vuelve incompleta, pero no entra en la limpieza de 7 días: esa solo mira cuentas que nunca
estuvieron completas (`user.completed_at` vacío).
