# guía de configuración, operación y validación

## Alcance

Esta guía cubre la preparación local del sistema, el inicio del servidor y el cliente, y el flujo normal de nómina. Las credenciales y los datos de empleados son locales y no deben copiarse a esta documentación.

## Requisitos

- Node.js y Corepack instalados.
- Acceso a PostgreSQL/Neon para ejecutar migraciones y semillas.
- Las dependencias instaladas en `server` y `client`.

El servidor declara `pnpm@12.21.0`. Usa Corepack para invocar pnpm; `npm run` en el servidor puede rechazarse por la validación `devEngines`.

## Configuración local

Desde PowerShell, en la carpeta `nomina`:

```powershell
if (-not (Test-Path .\server\.env)) {
  Copy-Item .\server\.env.example .\server\.env
}
```

Completa `server\.env` localmente:

| Variable | Uso |
| --- | --- |
| `DATABASE_URL` | Conexión pooled para el servidor. |
| `DATABASE_URL_DIRECT` | Conexión directa usada preferentemente por las migraciones. |
| `PORT` | Puerto del servidor; por defecto, `3000`. |
| `AUTH_SECRET` | Secreto aleatorio de al menos 32 caracteres para firmar los tokens de acceso. |
| `AUTH_ACCESS_TTL_SECONDS` | Duración del token de acceso en segundos; por defecto, `900` (15 minutos). |
| `AUTH_REFRESH_TTL_SECONDS` | Duración del refresh token en segundos; por defecto, `604800` (7 días). |
| `CLIENT_ORIGIN` | Origen(es) del cliente autorizados por CORS con credenciales (separados por coma). |
| `SEED_ADMIN_PASSWORD` | Contraseña inicial del administrador demo al crear ese usuario. |

Obtén las conexiones pooled y direct desde Neon. No uses las credenciales del almacenamiento S3 como URL de PostgreSQL. No compartas ni registres `server\.env`.

`SEED_ADMIN_PASSWORD` solo se aplica cuando el seed crea el usuario `admin`. Volver a ejecutar el seed no cambia la contraseña de un administrador existente.

## Instalación y preparación de la base de datos

Instala dependencias por separado:

```powershell
Set-Location .\server
corepack pnpm install
Set-Location ..\client
corepack pnpm install
```

Desde `nomina\server`, aplica las migraciones y luego las semillas en este orden:

```powershell
corepack pnpm run db:migrate
corepack pnpm run db:seed
corepack pnpm run db:seed:permisos
corepack pnpm run db:seed:nomina
```

Las semillas agregan datos base de demostración. Confirma la rama y el contenido de la base antes de ejecutarlas en un entorno con datos reales.

## Iniciar la aplicación

Abre dos terminales de PowerShell.

Servidor:

```powershell
Set-Location .\server
corepack pnpm run dev
```

Cliente:

```powershell
Set-Location .\client
corepack pnpm run dev
```

El servidor usa `http://localhost:3000`; el cliente muestra en la terminal la URL local de Vite. El endpoint `GET /health` informa el estado de conexión a la base de datos.

## Inicio de sesión y seguridad

El inicio de sesión se realiza en `POST /api/auth/login` con `username`, `password` y la empresa (`empresa` con el RIF o `empresaId` con su UUID). La empresa es obligatoria porque el nombre de usuario solo es único dentro de cada empresa. Si hay más de una coincidencia para la empresa indicada, el servidor responde `409` con código `EMPRESA_REQUERIDA`. La respuesta exitosa contiene el token de sesión. Las rutas protegidas requieren `Authorization: Bearer <token>` y `x-empresa-id` con la empresa asociada a esa sesión. La aplicación cliente los envía desde la sesión autenticada.

Un usuario bloqueado (por intentos fallidos o por un administrador) no puede usar un token vigente ni renovar su sesión. Al vencer el bloqueo de 15 minutos el contador de intentos fallidos se reinicia.

No uses valores de ejemplo como secretos. Si se rota `AUTH_SECRET`, los tokens emitidos con el secreto anterior dejan de ser válidos y los usuarios tendrán que iniciar sesión de nuevo.

## Flujo de nómina

1. Verifica que la empresa tenga personas con contratos vigentes, salarios y los conceptos aplicables.
2. Crea un período con frecuencia, fechas de inicio/fin y fecha de pago.
3. Calcula la prenómina y revisa sus importes antes de aprobarla.
4. Aprueba la prenómina y procesa el período para generar recibos.
5. Revisa e imprime los recibos desde el módulo de recibos.
6. Registra el pago únicamente después de confirmar el pago real.

Para validar en una base compartida o productiva, usa datos demo autorizados. No marques recibos reales como pagados para probar la interfaz.

## Validaciones disponibles

Desde `nomina\server`:

```powershell
corepack pnpm run test
node --check src/server.js
```

`pnpm run test` ejecuta con el runner de Node las pruebas de cálculo de nómina, del control de intentos/bloqueo (A3) y de los validadores de sesión.

Desde `nomina\client`:

```powershell
corepack pnpm run lint
corepack pnpm run build
```

Las pruebas manuales por fase están en `server\docs\pruebas-fase-b.md`, `server\docs\pruebas-fase-c.md` y `server\docs\pruebas-fase-d1.md`.

## Solución de problemas

- **`pnpm` no se reconoce:** ejecuta `corepack pnpm ...`.
- **`ENOTFOUND` con un host de ejemplo:** reemplaza toda la URL de ejemplo en `server\.env` por la cadena correspondiente de Neon.
- **Fallo de autenticación del administrador demo:** comprueba la contraseña existente. El seed no restablece la contraseña de un usuario ya creado.
- **Sesión inválida tras cambiar el secreto:** inicia sesión de nuevo para recibir un token firmado con el nuevo `AUTH_SECRET`.