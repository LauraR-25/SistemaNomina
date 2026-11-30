# Sistema de Nómina Multiempresa

Aplicación web para administrar la nómina de varias empresas: personas,
contratos, conceptos, novedades, prenómina, recibos de pago y seguridad por
perfiles y permisos.

- **Servidor:** Node.js + Express + PostgreSQL (Neon).
- **Cliente:** React + Vite.
- **Gestor de paquetes:** pnpm (no usar npm ni yarn).

## Estructura del repositorio

```
SistemaNominaMultiempresa/
├─ client/                         Aplicación React (Vite)
├─ server/                         API REST (Express)
│  ├─ db/migrations/               Migraciones SQL 001 a 008
│  ├─ scripts/                     migrate.js y semillas
│  └─ docs/                        Guías y pruebas por fase
├─ docs/                           Modelo de datos (HTML y PDF)
├─ CONVENCIONES.md                 Reglas de trabajo del equipo
├─ Tareas_Equipo_Sistema_Nomina.txt Reparto de tareas
└─ README.md                       Este archivo
```

## Requisitos

- Node.js (recomendado 20 o superior; el proyecto se probó con Node 25).
- pnpm. El servidor declara `pnpm@12.21.0` en `package.json`; si no lo tienes,
  instálalo con `npm install -g pnpm` o actívalo con Corepack.
- Una base de datos PostgreSQL. En el proyecto se usa una branch de Neon.
- Git.

## 1. Clonar e instalar

```powershell
git clone <url-del-repositorio>
Set-Location SistemaNominaMultiempresa

Set-Location server
pnpm install

Set-Location ..\client
pnpm install
```

## 2. Configurar el servidor (.env)

Copia el archivo de ejemplo y complétalo:

```powershell
Set-Location server
Copy-Item .env.example .env
```

Variables de `server/.env`:

| Variable | Uso |
| --- | --- |
| `DATABASE_URL` | Cadena de conexión *pooled* de PostgreSQL/Neon que usa el servidor. |
| `DATABASE_URL_DIRECT` | Cadena *directa*; la usan preferentemente las migraciones. |
| `PORT` | Puerto del servidor. Por defecto `3000`. |
| `AUTH_SECRET` | Secreto aleatorio de al menos 32 caracteres para firmar las sesiones. |
| `AUTH_TOKEN_TTL_SECONDS` | Duración del token de sesión en segundos. Por defecto `28800`. |
| `SEED_ADMIN_PASSWORD` | Contraseña inicial del usuario `admin` al ejecutar la semilla base. |

Reglas importantes:

- Cada persona usa **su propia branch** de la base de datos en Neon.
- `server/.env` **nunca** se sube a git.
- Si `AUTH_SECRET` cambia, los tokens emitidos antes dejan de ser válidos.

Opcional en el cliente: crear `client/.env` con `VITE_API_URL` si la API no está
en `http://localhost:3000`. Si no se define, el cliente usa ese valor por
defecto.

## 3. Preparar la base de datos

Desde `server`, ejecuta las migraciones y luego las semillas **en este orden**:

```powershell
Set-Location server
pnpm run db:migrate
pnpm run db:seed
pnpm run db:seed:permisos
pnpm run db:seed:nomina
```

- `db:migrate` aplica las migraciones `001` a `008` (solo las pendientes).
- `db:seed` crea el país base, bancos, empresa demo, persona y usuario `admin`,
  además de los conceptos base. Requiere `SEED_ADMIN_PASSWORD`.
- `db:seed:permisos` crea subsistemas, opciones, métodos y permisos del perfil
  `ADMIN`.
- `db:seed:nomina` agrega conceptos y parámetros de aportes de ley (IVSS, RPE,
  FAOV, INCES).

Las semillas son idempotentes y están pensadas para datos de demostración.
Revisa la branch y el contenido de la base antes de ejecutarlas en un entorno
con datos reales.

## 4. Arrancar servidor y cliente

Abre dos terminales.

Servidor (`http://localhost:3000`):

```powershell
Set-Location server
pnpm run dev
```

Cliente (Vite muestra la URL local, normalmente `http://localhost:5173`):

```powershell
Set-Location client
pnpm run dev
```

Comprueba la conexión a la base con `GET http://localhost:3000/health`.

## 5. Iniciar sesión

El login se hace contra `POST /api/auth/login` con `username`, `password` y,
opcionalmente, `empresaId`. Al autenticarse se obtiene un token de sesión; las
rutas protegidas requieren `Authorization: Bearer <token>` y el header
`x-empresa-id`.

Credenciales de demostración: usuario `admin` y la contraseña definida en
`SEED_ADMIN_PASSWORD`. Cambia esa contraseña en cuanto dejes de usar datos demo.

## Scripts útiles

Desde `server`:

| Comando | Descripción |
| --- | --- |
| `pnpm run dev` | Servidor con recarga automática. |
| `pnpm start` | Servidor en modo normal. |
| `pnpm run db:migrate` | Aplica migraciones pendientes. |
| `pnpm run db:seed` | Semilla base (país, empresa, admin, conceptos). |
| `pnpm run db:seed:permisos` | Semilla de seguridad (opciones y permisos). |
| `pnpm run db:seed:nomina` | Semilla de conceptos y aportes de ley. |

Desde `client`:

| Comando | Descripción |
| --- | --- |
| `pnpm run dev` | Servidor de desarrollo Vite. |
| `pnpm run build` | Compila para producción. |
| `pnpm run preview` | Sirve la compilación de producción. |
| `pnpm run lint` | Ejecuta oxlint. |

## Pruebas y calidad

Antes de dar una tarea por terminada (detalle en `CONVENCIONES.md`):

```powershell
# Servidor
node --test server/src/calculos/nomina.test.js
node --check server/src/server.js

# Cliente
Set-Location client
pnpm run lint
pnpm run build
```

Las pruebas manuales por fase están en `server/docs/pruebas-fase-b.md`,
`server/docs/pruebas-fase-c.md` y `server/docs/pruebas-fase-d1.md`.

## Documentación

- `CONVENCIONES.md`: reglas de git, base de datos, código y definición de
  terminado.
- `server/docs/guia-operacion.md`: guía de operación y flujo de nómina.
- `docs/modelo-datos.pdf`: modelo de datos vigente (migraciones 001 a 008).
- `docs/modelo-datos.html`: fuente imprimible del modelo de datos.

## Solución de problemas

- **`pnpm` no se reconoce:** instálalo con `npm install -g pnpm` o usa
  `corepack pnpm ...`.
- **`ENOTFOUND` con un host de ejemplo:** reemplaza toda la URL en
  `server/.env` por la cadena real de Neon.
- **Error al crear el admin:** define `SEED_ADMIN_PASSWORD`. Si el usuario ya
  existe, la semilla no cambia su contraseña.
- **Sesión inválida tras cambiar `AUTH_SECRET`:** vuelve a iniciar sesión.
