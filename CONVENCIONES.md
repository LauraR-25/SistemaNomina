# Convenciones del proyecto

Reglas de trabajo comunes para todo el equipo. Provienen de la sección 0 de
`Tareas_Equipo_Sistema_Nomina.txt` y aplican a cualquier cambio en el
repositorio.

## Git

- Una rama por tarea y un pull request. Nadie sube directo a `main`.
- Antes de empezar cada tarea: `git pull`.
- Nombres de rama sugeridos: `a1-novedades-horas`, `b2-calculo-nomina`, etc.

## Base de datos (Neon)

- Cada persona crea su propia branch de la base de datos en Neon y pone su
  cadena de conexión en su `server/.env`.
- El archivo `.env` **NO** se sube nunca a git. Si alguna vez se compartió con
  credenciales reales, hay que cambiar la contraseña de la base de datos.

## Archivos compartidos

Avisar al grupo antes de tocar estos archivos, porque son los que más generan
conflictos:

- `server/src/routes/index.js`
- `client/src/AppShell.jsx`
- `client/src/config/navigation.config.js`
- `client/src/config/status.config.js`
- `package.json` y `pnpm-lock.yaml` (cliente y servidor)
- Las migraciones de `server/db/migrations/`

## Migraciones

- Casi no deberían hacer falta más migraciones. Si alguien necesita una, avisa
  antes y reserva el número (`009` para uno, `010` para otro).
- Nunca se editan las migraciones `001` a `008` (ya están aplicadas).
- Los cambios se hacen con una migración nueva y **solo aditiva**.

## Convenciones de código

- Gestor de paquetes: **pnpm** (nunca npm ni yarn).
- No instalar dependencias sin avisar al grupo.
- Backend: `rutas -> controlador -> servicio -> validador`.
- Respuestas del servidor: `{ ok, data, message }`.
- Errores de PostgreSQL: `23505 -> 409`, `23503 -> 400`.
- Todo endpoint filtra por la empresa de la sesión (header `x-empresa-id`);
  si falta, responde `400`.
- Frontend: los hooks usan `services/api.js` (nunca `fetch` directo).
- `DataTable`: las columnas con `render` reciben `(valor, fila, indice)`.
- Colores solo con variables del tema (nunca hexadecimales en componentes).
- Archivos en **UTF-8 sin BOM**. No escribir archivos con redirecciones de
  PowerShell (`>`), corrompen los acentos.

## Para dar una tarea por terminada

1. `pnpm lint` (cliente): máximo 3 avisos (los 3 contextos).
2. `pnpm build` (cliente) sin errores.
3. `node --check` de cada archivo del servidor que se toque.
4. Probar en el navegador, con la consola abierta (F12) sin errores en rojo.
5. Pull request con una lista de lo que se hizo y cómo probarlo.
