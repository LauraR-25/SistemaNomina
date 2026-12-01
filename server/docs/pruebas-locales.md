# Pruebas locales

Cada desarrollador usa una base PostgreSQL local independiente. Estos pasos no modifican Neon.

## Preparar la base

Cada equipo necesita PostgreSQL instalado directamente en Windows y ejecutándose como servicio. En esta laptop, el servicio local escucha en el puerto `5433`; si en otra laptop usa otro puerto, actualiza `LOCAL_DEMO_DB_PORT`, `DATABASE_URL` y `DATABASE_URL_DIRECT` en `server/.env.local` para que coincidan.

```powershell
Copy-Item .\server\.env.local.example .\server\.env.local
```

Hazlo solo la primera vez; si `server/.env.local` ya existe, conserva ese archivo y edita los valores necesarios.

Conéctate a PostgreSQL como administrador local (por ejemplo, desde pgAdmin o `psql`) y crea el usuario y la base de desarrollo. En `psql`, usa el puerto configurado en esa laptop; la contraseña de administrador se escribe localmente y no se comparte:

```sql
CREATE ROLE nomina_dev WITH LOGIN PASSWORD 'nomina_dev_local';
CREATE DATABASE sistema_nomina_local OWNER nomina_dev;
```

Si el rol o la base ya existen, no vuelvas a ejecutar el `CREATE` correspondiente. La aplicación se conecta con el usuario local `nomina_dev`, no con la cuenta de administrador de PostgreSQL.

Ejecuta una sola vez (o de nuevo para reponer los datos demo):

```powershell
pnpm --dir server run db:seed:local-demo
```

El seed solo acepta loopback, el puerto indicado en `LOCAL_DEMO_DB_PORT` y la base `sistema_nomina_local`; Neon no se modifica. El seed crea la empresa demo, permisos, datos de nómina y el usuario administrador local.

## Iniciar la aplicación

Abre dos terminales desde la raíz:

```powershell
pnpm --dir server run dev
pnpm --dir client run dev
```

Abre la URL que Vite indique en la terminal, normalmente `http://localhost:5173` o `http://localhost:5174`.

## Acceso de prueba

En el inicio de sesión usa:

- Empresa (RIF): `J-40123456-7`
- Usuario: `demo.admin`
- Contraseña: `Admin1234*`

Es una cuenta de administrador únicamente para bases locales de desarrollo. No la uses en Neon, producción ni con datos reales. Cada compañero instala/usa su PostgreSQL local y ejecuta el seed en su laptop; tendrán los mismos datos iniciales, pero los cambios de cada base local no se comparten. Los datos reales del sistema continúan en Neon.
