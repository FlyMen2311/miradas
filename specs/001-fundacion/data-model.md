# Modelo de datos 001

La 001 no crea tablas ni guarda nada. Solo hay dos estados, uno en la API y otro en la app.

## Salud del servidor (API, dominio)

| Campo | Valores | Regla |
| --- | --- | --- |
| `status` | `ok`, `unavailable` | `ok` solo si todas las sondas están en `ok` |
| `checks.database` | `ok`, `down` | `down` si `SELECT 1` falla o tarda más de 2 s |

Se calcula en cada petición; no se guarda.

## Estado de la conexión (app)

```text
comprobando ──200──▶ listo
     │
     └── 503, error de red o 10 s ──▶ sin-servidor ── «Reintentar» ──▶ comprobando
```

- Al abrir la app se empieza en `comprobando`.
- Ni `listo` ni `sin-servidor` vuelven a preguntar solos (principio XI).
