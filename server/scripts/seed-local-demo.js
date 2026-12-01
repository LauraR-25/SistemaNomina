import bcrypt from 'bcryptjs';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarEntorno } from '../src/config/env.js';

const serverDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const rifEmpresaDemo = 'J-40123456-7';
const usernameDemo = 'demo.admin';
const cedulaDemo = 'V-30100006';

function validarBaseLocal(connectionString) {
  if (!connectionString) {
    throw new Error('Configura DATABASE_URL en server/.env.local.');
  }

  const localPort = process.env.LOCAL_DEMO_DB_PORT;
  if (!/^[1-9]\d{0,4}$/.test(localPort ?? '') || Number(localPort) > 65535) {
    throw new Error(
      'Configura LOCAL_DEMO_DB_PORT con el puerto de PostgreSQL local.'
    );
  }

  const url = new URL(connectionString);
  const database = decodeURIComponent(url.pathname.slice(1));
  const hostname = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    !['localhost', '127.0.0.1', '::1'].includes(hostname) ||
    url.port !== localPort ||
    database !== 'sistema_nomina_local'
  ) {
    throw new Error(
      `Seed cancelado: solo se permite PostgreSQL local en el puerto ${localPort}, base sistema_nomina_local. Neon no fue modificada.`
    );
  }

  if (process.env.DATABASE_URL_DIRECT) {
    const direct = new URL(process.env.DATABASE_URL_DIRECT);
    const directDatabase = decodeURIComponent(direct.pathname.slice(1));
    const directHost = direct.hostname.replace(/^\[|\]$/g, '').toLowerCase();
    if (
      !['localhost', '127.0.0.1', '::1'].includes(directHost) ||
      direct.port !== localPort ||
      directDatabase !== 'sistema_nomina_local'
    ) {
      throw new Error(
        'Seed cancelado: DATABASE_URL_DIRECT también debe apuntar a la base local.'
      );
    }
  }
}

function ejecutarSeed(archivo, env) {
  console.log(`\nEjecutando ${archivo}...`);
  execFileSync(process.execPath, [resolve(serverDirectory, 'scripts', archivo)], {
    cwd: serverDirectory,
    env,
    stdio: 'inherit',
  });
}

async function crearUsuarioDemo(password) {
  const { closePool, withTransaction } = await import('../src/config/db.js');
  try {
    await withTransaction(async (client) => {
      const empresa = await client.query(
        'SELECT id FROM empresa WHERE rif = $1 AND activo = TRUE FOR UPDATE',
        [rifEmpresaDemo]
      );
      if (empresa.rowCount !== 1) {
        throw new Error('No se encontró exactamente una empresa demo activa.');
      }
      const empresaId = empresa.rows[0].id;

      const perfil = await client.query(
        `SELECT id FROM perfil
         WHERE empresa_id = $1 AND nombre_perfil = 'ADMIN' AND activo = TRUE
         ORDER BY id LIMIT 1`,
        [empresaId]
      );
      if (perfil.rowCount !== 1) {
        throw new Error('Falta el perfil ADMIN activo en la empresa demo.');
      }

      const permisos = await client.query(
        'SELECT count(*)::int AS total FROM permiso_metodo WHERE perfil_id = $1',
        [perfil.rows[0].id]
      );
      if (permisos.rows[0].total === 0) {
        throw new Error('El perfil ADMIN no tiene permisos de rutas configurados.');
      }

      let persona = await client.query(
        'SELECT id FROM persona WHERE empresa_id = $1 AND upper(cedula) = upper($2)',
        [empresaId, cedulaDemo]
      );
      let personaId;
      if (persona.rows[0]) {
        personaId = persona.rows[0].id;
      } else {
        persona = await client.query(
          `INSERT INTO persona (
             empresa_id, cedula, primer_nombre, primer_apellido, estado
           )
           VALUES ($1, $2, 'Demo', 'Acceso', 'ACTIVO')
           RETURNING id`,
          [empresaId, cedulaDemo]
        );
        personaId = persona.rows[0].id;
      }

      const existente = await client.query(
        `SELECT id, persona_id FROM usuario
         WHERE empresa_id = $1 AND lower(username) = lower($2)
         FOR UPDATE`,
        [empresaId, usernameDemo]
      );
      const passwordHash = await bcrypt.hash(password, 10);
      let usuarioId;

      if (existente.rows[0]) {
        if (String(existente.rows[0].persona_id) !== String(personaId)) {
          throw new Error('demo.admin ya pertenece a otra persona; no se modificó.');
        }
        usuarioId = existente.rows[0].id;
        await client.query(
          `UPDATE usuario
           SET password_hash = $1, activo = TRUE,
               debe_cambiar_clave = FALSE, intentos_fallidos = 0,
               bloqueado_hasta = NULL, updated_at = now()
           WHERE id = $2`,
          [passwordHash, usuarioId]
        );
      } else {
        const usuarioPersona = await client.query(
          'SELECT id FROM usuario WHERE empresa_id = $1 AND persona_id = $2 LIMIT 1',
          [empresaId, personaId]
        );
        if (usuarioPersona.rows[0]) {
          throw new Error('La persona demo ya tiene otro usuario; no se modificó.');
        }
        const insertado = await client.query(
          `INSERT INTO usuario (
             empresa_id, persona_id, username, password_hash,
             activo, debe_cambiar_clave, intentos_fallidos
           )
           VALUES ($1, $2, $3, $4, TRUE, FALSE, 0)
           RETURNING id`,
          [empresaId, personaId, usernameDemo, passwordHash]
        );
        usuarioId = insertado.rows[0].id;
      }

      await client.query(
        `INSERT INTO usuario_perfil (usuario_id, perfil_id)
         VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [usuarioId, perfil.rows[0].id]
      );
    });
  } finally {
    await closePool();
  }
}

async function seedLocalDemo() {
  cargarEntorno();
  validarBaseLocal(process.env.DATABASE_URL);

  const password = process.env.DEMO_ADMIN_PASSWORD;
  if (
    !password ||
    password.length < 8 ||
    !/[A-ZÁÉÍÓÚÑ]/.test(password) ||
    !/[0-9]/.test(password) ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    throw new Error(
      'Configura DEMO_ADMIN_PASSWORD válida en server/.env.local (mínimo 8 caracteres, una mayúscula y un número).'
    );
  }

  const env = {
    ...process.env,
    SEED_ADMIN_PASSWORD: password,
    SEED_RRHH_PASSWORD: password,
    SEED_CONTADOR_PASSWORD: password,
    SEED_USUARIO_PASSWORD: password,
  };

  for (const archivo of [
    'migrate.js',
    'seed.js',
    'seed-nomina-base.js',
    'seed-permisos.js',
    'seed-seguridad.js',
    'seed-demo.js',
  ]) {
    ejecutarSeed(archivo, env);
  }

  await crearUsuarioDemo(password);
  console.log('\nSeed local completado. Usuario demo.admin con perfil ADMIN.');
}

seedLocalDemo().catch((error) => {
  console.error(`No se pudo preparar la base demo local: ${error.message}`);
  process.exitCode = 1;
});
