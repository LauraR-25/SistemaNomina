# Sistema de Nómina Multiempresa

Guía general del proyecto: propósito, arquitectura, módulos, base de datos,
configuración, arranque, pruebas y operación. No contiene credenciales reales;
las credenciales demo indicadas son públicas y solo aplican al modo de desarrollo
local.

## 1. Resumen

Aplicación web para administrar nóminas de varias empresas desde una sola
plataforma. El sistema organiza los datos por empresa y ofrece módulos de
recursos humanos, conceptos y novedades, prenómina, recibos, préstamos,
catálogos y control de acceso.

| Componente | Tecnología |
|---|---|
| Cliente web | React 19, Vite y JavaScript ES modules |
| API | Node.js, Express 5 |
| Base de datos | PostgreSQL; el proyecto admite Neon |
| Acceso a PostgreSQL | `pg` |
| Paquetes | pnpm; el servidor fija `pnpm@12.21.0` |
| Pruebas del servidor | `node:test` |
| Lint y build del cliente | Oxlint y Vite |

## 2. Arranque rápido en Windows PowerShell

Abre dos terminales desde la raíz del repositorio. Si las dependencias ya están
instaladas, ejecuta únicamente los comandos `dev`.

**Terminal 1 — servidor:**

```powershell
Set-Location .\server
corepack pnpm run dev
```

**Terminal 2 — cliente:**

```powershell
Set-Location .\client
corepack pnpm run dev
```

El servidor escucha en `http://localhost:3000` salvo que `PORT` indique otro
puerto. Vite muestra la URL del cliente en su terminal, normalmente
`http://localhost:5173`.

### Demostración offline sin servidor ni PostgreSQL

Para mostrar la interfaz y editar datos de ejemplo localmente, inicia solo el
cliente:

```powershell
Set-Location .\client
pnpm run dev
```

En desarrollo local, el modo demo está habilitado por defecto. Usa estas
credenciales públicas de demostración:

| Campo | Valor |
|---|---|
| Usuario | `demo` |
| Contraseña | `NominaDemo2026` |
| RIF | `J-40123456-7` |

El modo demo simula las operaciones de los módulos y guarda sus datos en el
`localStorage` del navegador. Las solicitudes de cuenta se pueden revisar y
aprobar desde **RR. HH. > Solicitudes de cuenta**. No requiere iniciar el
backend, conectarse a Neon ni usar PostgreSQL; tampoco modifica la base de
datos. Los cambios y las cuentas nuevas pertenecen a ese navegador y no se
comparten con otros compañeros. La prenómina y los pagos son simulaciones, no
operaciones reales.

El modo demo se deshabilita en la compilación de producción. Para usar la API
real durante desarrollo, define `VITE_LOCAL_DEMO=false` en el entorno local del
cliente y reinicia Vite.

Para instalar dependencias por primera vez, ejecuta una vez en cada terminal,
desde la carpeta indicada:

```powershell
corepack pnpm install
```

El endpoint `GET http://localhost:3000/health` permite comprobar si el servidor
responde y alcanza la base de datos configurada.

> **Destino de la base:** el backend carga `server/.env.local` con prioridad
> sobre `server/.env`. En este workspace, el archivo local apunta a PostgreSQL
> de pruebas. Comprueba qué entorno corresponde antes de operar contra Neon.
> Iniciar la API no aplica migraciones ni ejecuta seeds.

## 3. Estructura del repositorio

```text
SistemaNominaMultiempresa/
├── client/
│   ├── public/
│   └── src/
│       ├── components/       Componentes agrupados por módulo
│       ├── config/           Navegación, páginas, permisos y tema
│       ├── context/          Sesión, layout y notificaciones
│       ├── hooks/            Lógica reutilizable de interfaz y módulos
│       ├── layouts/          Layout principal y autenticación
│       ├── pages/            Páginas funcionales
│       ├── router/           Resolución y protección de rutas
│       ├── services/         Cliente de API
│       └── styles/           Estilos, tokens y temas
├── server/
│   ├── db/migrations/        Migraciones SQL 001–011
│   ├── docs/                 Guía operativa y pruebas por fase
│   ├── scripts/              Migración, seeds y utilidades
│   └── src/
│       ├── calculos/         Cálculos de nómina
│       ├── config/           Entorno y conexión PostgreSQL
│       ├── controllers/      Adaptación de HTTP a servicios
│       ├── middlewares/      Sesión, permisos y errores
│       ├── repositories/     Acceso a datos
│       ├── routes/           Rutas REST
│       ├── security/         Políticas y rutas de permisos
│       ├── services/         Reglas de negocio
│       ├── utils/            Utilidades
│       └── validators/       Validación de entradas
├── docs/                     Modelo de datos en HTML y PDF
├── CONVENCIONES.md           Convenciones del equipo
└── README.md                 Introducción y comandos básicos
```

## 4. Arquitectura y flujo de solicitudes

### Cliente

`client/src/main.jsx` monta los proveedores de autenticación, notificaciones y
layout. `AppShell.jsx` resuelve la página activa y el acceso; la navegación y el
registro de páginas viven en `client/src/config/` y `client/src/router/`.

Las páginas usan hooks y servicios del cliente. `client/src/services/api.js`
centraliza las peticiones, envía credenciales de cookies, el token Bearer y el
header `x-empresa-id`, y gestiona la renovación de sesión.

### Servidor

Flujo general:

```text
Cliente → rutas Express → middleware de sesión/permisos
        → controlador → servicio/reglas de negocio → PostgreSQL
```

`server/src/app.js` configura CORS, JSON, cookies, health check, rutas y manejo
de errores. `server/src/server.js` inicia el servidor, carga el mapa de permisos
y cierra el pool durante el apagado.

`GET /health` prueba el acceso a la base de datos. Las rutas de autenticación
están bajo `/api/auth`; el resto de rutas de negocio requiere una sesión firmada
y autorización por método.

## 5. Módulos funcionales

| Módulo | Funciones principales |
|---|---|
| Autenticación | Inicio y cierre de sesión, renovación, perfil, cambio obligatorio de clave, recuperación y verificación de cuenta por correo |
| Autoservicio | Perfil, contrato, recibos, préstamos, cuotas, cuentas bancarias y afiliaciones de la persona autenticada |
| Catálogos | Países, bancos, empresas y cuentas bancarias |
| RR. HH. | Personas, cargos, contratos e historial salarial; revisión de solicitudes de cuenta |
| Conceptos y novedades | Conceptos de nómina, asignaciones a contratos, novedades, horas, aportes y afiliaciones de ley |
| Nómina | Períodos, cálculo/revisión/aprobación de prenómina, procesamiento, recibos, pagos y dashboard |
| Préstamos | Préstamos, aprobación y cuotas |
| Seguridad | Usuarios, perfiles, opciones, métodos y asignación de permisos |

El menú del cliente se filtra según las opciones devueltas por la API. El
servidor verifica permisos por método y perfil; ocultar un módulo en el cliente
no sustituye la autorización del backend.

## 6. API REST

Prefijo común: `/api`. Grupos principales:

| Prefijo | Área |
|---|---|
| `/health` | Estado del servidor y conexión a la base |
| `/api/auth` | Login, refresh, logout, perfil, cambio/recuperación de clave y verificación de cuenta |
| `/api/catalogos` | Países, bancos, empresas y cuentas bancarias |
| `/api/rrhh` | Personas, cargos, contratos y salarios |
| `/api/conceptos` | Conceptos, asignaciones, novedades, horas y aportes |
| `/api/nomina` | Períodos, prenómina, procesamiento, recibos y pagos |
| `/api/prestamos` | Préstamos y cuotas |
| `/api/seguridad` | Solicitudes, usuarios, perfiles y permisos |
| `/api/mis` | Autoservicio de la persona autenticada |

Las rutas no públicas requieren `Authorization: Bearer <token>` y, para las
operaciones de empresa, el header `x-empresa-id`. El cliente los agrega desde
la sesión. El middleware del servidor comprueba que la empresa corresponda a la
sesión y aplica las políticas de perfil/opción/método.

## 7. Base de datos

El modelo relacional está versionado en `server/db/migrations/`. La última
migración disponible es `011_account_email_verification.sql`.

| Migración | Área |
|---|---|
| `001_enums.sql` | Tipos enum del dominio de nómina y RR. HH. |
| `002_catalogos_seguridad.sql` | País, empresa, persona, usuarios, perfiles, permisos y cuentas bancarias |
| `003_rrhh_contratos.sql` | Cargos, contratos e historial salarial |
| `004_conceptos_ley.sql` | Conceptos, asignaciones y aportes legales |
| `005_periodos.sql` | Períodos de nómina |
| `006_novedades_horas_prestamos.sql` | Novedades, horas, préstamos y cuotas |
| `007_prenomina_recibos.sql` | Ejecuciones, resultados, detalles y recibos |
| `008_trazabilidad_y_ley.sql` | Campos de trazabilidad y datos adicionales de aportes |
| `009_usuario_debe_cambiar_clave_default.sql` | Default de cambio de clave inicial |
| `010_account_access.sql` | Solicitudes de cuenta, tokens de restablecimiento e índices únicos |
| `011_account_email_verification.sql` | Verificación de correo y estado de solicitud |

Entidades principales: empresas, personas, cargos, contratos y salarios;
usuarios/perfiles/permisos; conceptos/asignaciones; novedades/horas/aportes;
períodos/ejecuciones/resultados; préstamos/cuotas; y recibos/detalles/pagos.

`server/scripts/migrate.js` registra archivos aplicados en
`schema_migrations`. Usa `DATABASE_URL_DIRECT` si está definida y, si no,
`DATABASE_URL`. El servicio del backend crea su pool de runtime con
`DATABASE_URL`.

La auditoría de solo lectura realizada para este workspace encontró las 11
migraciones registradas en Neon y coincidencia de las 36 tablas de aplicación
y sus columnas con las migraciones locales. Esto verifica estructura, no el
contenido de las filas ni la exactitud de datos de negocio.

## 8. Configuración de entorno

Los archivos de entorno son locales y no deben copiarse a documentación,
capturas, commits o mensajes. Usa los ejemplos como referencia y completa los
valores únicamente en tu equipo.

### Servidor

Variables disponibles en `server/.env.example`:

| Variable | Propósito |
|---|---|
| `DATABASE_URL` | Conexión PostgreSQL de runtime |
| `DATABASE_URL_DIRECT` | Conexión preferida por el migrador |
| `PORT` | Puerto HTTP; default `3000` |
| `AUTH_SECRET` | Firma de tokens de sesión |
| `AUTH_ACCESS_TTL_SECONDS`, `AUTH_REFRESH_TTL_SECONDS` | Duración de tokens |
| `CLIENT_ORIGIN` | Orígenes CORS permitidos |
| `PUBLIC_APP_URL` | URL pública usada en enlaces por correo |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Envío de correo |
| `PASSWORD_RESET_TTL_MINUTES`, `ACCOUNT_EMAIL_VERIFICATION_TTL_MINUTES` | Vigencia de enlaces de cuenta |
| `SEED_ADMIN_PASSWORD`, `SEED_RRHH_PASSWORD`, `SEED_CONTADOR_PASSWORD`, `SEED_USUARIO_PASSWORD` | Contraseñas iniciales de usuarios demo |

`server/src/config/env.js` carga primero `.env.local` con sobrescritura y luego
`.env` como fallback. Por eso `.env.local` puede determinar la base usada por
el backend y el migrador aunque `.env` apunte a otra. Verifica siempre el
destino sin imprimir las URLs ni credenciales.

### Cliente

`VITE_API_URL` permite indicar el origen base del backend; el cliente agrega
`/api`. Si no está definida, usa `http://localhost:3000/api`.
`VITE_LOCAL_DEMO=false` deshabilita el modo demo offline durante desarrollo.

## 9. Flujo de nómina

1. Preparar empresa, personas, contratos, salarios y conceptos activos.
2. Crear un período de pago.
3. Registrar y aprobar novedades, horas u otros conceptos aplicables.
4. Calcular la prenómina y revisar sus resultados.
5. Aprobar la ejecución y procesar el período.
6. Consultar los recibos generados.
7. Registrar un pago únicamente cuando se haya efectuado realmente.

Los servicios escriben en la base durante operaciones funcionales de la
aplicación. No uses una base con datos reales para pruebas que creen períodos,
procesen nómina o marquen recibos como pagados.

## 10. Scripts

Desde `server/`:

| Comando | Propósito |
|---|---|
| `corepack pnpm run dev` | Servidor en modo watch |
| `corepack pnpm start` | Servidor normal |
| `corepack pnpm test` | Pruebas con `node:test` |
| `corepack pnpm run db:migrate` | Aplicar migraciones pendientes |
| `corepack pnpm run db:seed` | Datos iniciales/demo |
| `corepack pnpm run db:seed:permisos` | Semilla de permisos |
| `corepack pnpm run db:seed:seguridad` | Semilla de seguridad |
| `corepack pnpm run db:seed:nomina` | Conceptos base y aportes |
| `corepack pnpm run db:seed:local-demo` | Datos de demostración local |
| `corepack pnpm run auth:limpiar-tokens` | Limpiar tokens vencidos |

Desde `client/`:

| Comando | Propósito |
|---|---|
| `corepack pnpm run dev` | Servidor de desarrollo Vite |
| `corepack pnpm run lint` | Oxlint |
| `corepack pnpm run build` | Compilación de producción |
| `corepack pnpm run preview` | Vista previa del build |

Las migraciones y semillas no forman parte del arranque del servidor. Revisa
siempre el destino y el contenido de la base antes de ejecutar scripts que
escriben.

## 11. Pruebas y validación

Comandos básicos desde la raíz:

```powershell
Set-Location .\server
corepack pnpm test
node --check .\src\server.js

Set-Location ..\client
corepack pnpm lint
corepack pnpm build
```

Las pruebas manuales por fase están en `server/docs/pruebas-fase-b.md`,
`server/docs/pruebas-fase-c.md`, `server/docs/pruebas-fase-d1.md` y
`server/docs/pruebas-locales.md`.

## 12. Seguridad y operación

- No subir `.env`, `.env.local` ni secretos a Git.
- Usar una branch de Neon adecuada al trabajo y verificar la URL activa antes
  de migraciones o seeds.
- Mantener autenticación por token, cookies de refresh y autorización por
  empresa, perfil, opción y método.
- No confiar en controles visuales del cliente para proteger operaciones.
- La documentación operativa recomienda conexión directa para migraciones;
  revisar que `DATABASE_URL_DIRECT` realmente sea un endpoint directo antes de
  ejecutar el migrador.
- La configuración PostgreSQL remota del backend usa
  `rejectUnauthorized: false`; la validación del certificado merece revisión
  antes de considerar la conexión endurecida para producción.
- Los datos actuales de Neon no se incluyen en este documento.

## 13. Convenciones del equipo y documentación relacionada

Consulta `CONVENCIONES.md` para reglas de ramas, pull requests, cambios de
migración, validación y estructura de código. La operación detallada y el
flujo funcional están en `server/docs/guia-operacion.md`; el modelo relacional
se encuentra en `docs/modelo-datos.html` y `docs/modelo-datos.pdf`.
