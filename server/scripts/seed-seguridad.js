import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  OPCIONES_SEGURIDAD,
  RUTAS_CON_PERMISO,
  SUBSISTEMAS_SEGURIDAD,
} from '../src/security/permission-routes.js';

dotenv.config({
  path: resolve(dirname(fileURLToPath(import.meta.url)), '../.env'),
});

const { closePool, pool, withTransaction } = await import('../src/config/db.js');

const PERFILES = [
  { nombre: 'ADMIN', descripcion: 'Superusuario de la empresa.' },
  { nombre: 'RRHH', descripcion: 'Gestion de recursos humanos.' },
  { nombre: 'CONTADOR', descripcion: 'Gestion de nomina y aprobaciones.' },
  { nombre: 'USUARIO', descripcion: 'Autoservicio del trabajador.' },
];

const USUARIOS_DEMO = [
  {
    perfil: 'RRHH',
    username: 'rrhh.demo',
    variableClave: 'SEED_RRHH_PASSWORD',
    cedula: 'V-30100002',
    nombre: 'Carlos',
    apellido: 'Ramirez',
  },
  {
    perfil: 'CONTADOR',
    username: 'contador.demo',
    variableClave: 'SEED_CONTADOR_PASSWORD',
    cedula: 'V-30100003',
    nombre: 'Luisa',
    apellido: 'Perez',
  },
  {
    perfil: 'USUARIO',
    username: 'usuario.demo',
    variableClave: 'SEED_USUARIO_PASSWORD',
    cedula: 'V-30100001',
    nombre: 'Maria',
    apellido: 'Gonzalez',
  },
];

function validarConfiguracion() {
  for (const demo of USUARIOS_DEMO) {
    const clave = process.env[demo.variableClave];
    if (!clave) {
      throw new Error(
        `Configura ${demo.variableClave} en server/.env antes de crear usuarios demo.`
      );
    }
    if (clave.length < 8 || !/[A-ZÁÉÍÓÚÑ]/.test(clave) || !/[0-9]/.test(clave)) {
      throw new Error(
        `${demo.variableClave} debe tener al menos 8 caracteres, una mayúscula y un número.`
      );
    }
  }
}

async function obtenerOCrearPerfil(client, empresaId, perfil) {
  const existente = await client.query(
    `SELECT id FROM perfil
     WHERE empresa_id = $1 AND nombre_perfil = $2
     ORDER BY id LIMIT 1`,
    [empresaId, perfil.nombre]
  );
  if (existente.rows[0]) return existente.rows[0].id;

  const creado = await client.query(
    `INSERT INTO perfil (empresa_id, nombre_perfil, descripcion, activo)
     VALUES ($1, $2, $3, TRUE) RETURNING id`,
    [empresaId, perfil.nombre, perfil.descripcion]
  );
  return creado.rows[0].id;
}

async function obtenerOCrearPersona(client, empresaId, demo) {
  const existente = await client.query(
    'SELECT id FROM persona WHERE empresa_id = $1 AND cedula = $2',
    [empresaId, demo.cedula]
  );
  if (existente.rows[0]) return existente.rows[0].id;

  const creada = await client.query(
    `INSERT INTO persona (
       empresa_id, cedula, primer_nombre, primer_apellido, estado
     )
     VALUES ($1, $2, $3, $4, 'ACTIVO') RETURNING id`,
    [empresaId, demo.cedula, demo.nombre, demo.apellido]
  );
  return creada.rows[0].id;
}

async function obtenerOCrearUsuario(client, empresaId, perfilId, demo, personaId) {
  const existente = await client.query(
    `SELECT id, persona_id FROM usuario
     WHERE empresa_id = $1 AND username = $2`,
    [empresaId, demo.username]
  );

  let usuarioId;
  if (existente.rows[0]) {
    usuarioId = existente.rows[0].id;
    if (
      existente.rows[0].persona_id &&
      String(existente.rows[0].persona_id) !== String(personaId)
    ) {
      throw new Error(
        `El usuario demo ${demo.username} ya está asociado a otra persona en la empresa ${empresaId}.`
      );
    }
    if (!existente.rows[0].persona_id) {
      await client.query('UPDATE usuario SET persona_id = $1 WHERE id = $2', [
        personaId,
        usuarioId,
      ]);
    }
  } else {
    const usuarioPersona = await client.query(
      'SELECT id FROM usuario WHERE empresa_id = $1 AND persona_id = $2 LIMIT 1',
      [empresaId, personaId]
    );
    if (usuarioPersona.rows[0]) {
      throw new Error(
        `La persona demo ${demo.cedula} ya tiene otro usuario en la empresa ${empresaId}.`
      );
    }

    const passwordHash = await bcrypt.hash(
      process.env[demo.variableClave],
      10
    );
    const creado = await client.query(
      `INSERT INTO usuario (
         empresa_id, persona_id, username, password_hash,
         activo, debe_cambiar_clave
       )
       VALUES ($1, $2, $3, $4, TRUE, TRUE) RETURNING id`,
      [empresaId, personaId, demo.username, passwordHash]
    );
    usuarioId = creado.rows[0].id;
  }

  await client.query(
    `INSERT INTO usuario_perfil (usuario_id, perfil_id)
     VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [usuarioId, perfilId]
  );
  return usuarioId;
}

async function seedSeguridad() {
  validarConfiguracion();

  const resumen = await withTransaction(async (client) => {
    const empresas = await client.query(
      'SELECT id FROM empresa WHERE activo = TRUE ORDER BY id'
    );
    if (empresas.rowCount === 0) {
      throw new Error('No hay empresas activas. Ejecuta primero el seed base.');
    }

    const subsistemaIds = new Map();
    for (const subsistema of SUBSISTEMAS_SEGURIDAD) {
      const resultado = await client.query(
        `INSERT INTO subsistema (nombre, descripcion, activo)
         VALUES ($1, $2, TRUE)
         ON CONFLICT (nombre) DO UPDATE
           SET descripcion = EXCLUDED.descripcion, activo = TRUE
         RETURNING id`,
        [subsistema.nombre, subsistema.descripcion]
      );
      subsistemaIds.set(subsistema.nombre, resultado.rows[0].id);
    }

    const opcionIds = new Map();
    for (const opcion of OPCIONES_SEGURIDAD) {
      const subsistemaId = subsistemaIds.get(opcion.subsistema);
      let resultado = await client.query(
        `SELECT id FROM opcion
         WHERE nombre = $1 AND subsistema_id = $2
         ORDER BY id LIMIT 1`,
        [opcion.nombre, subsistemaId]
      );
      if (!resultado.rows[0]) {
        resultado = await client.query(
          `INSERT INTO opcion (
             subsistema_id, nombre, descripcion, orden, activo
           )
           VALUES ($1, $2, $3, $4, TRUE) RETURNING id`,
          [subsistemaId, opcion.nombre, opcion.descripcion, opcion.orden]
        );
      }
      opcionIds.set(opcion.nombre, resultado.rows[0].id);
    }

    const catalogoMetodos = new Map();
    for (const permiso of RUTAS_CON_PERMISO) {
      const subsistemaId = subsistemaIds.get(permiso.subsistema);
      let clase = await client.query(
        `SELECT id FROM clase
         WHERE subsistema_id = $1 AND nombre = $2
         ORDER BY id LIMIT 1`,
        [subsistemaId, permiso.clase]
      );
      if (!clase.rows[0]) {
        clase = await client.query(
          `INSERT INTO clase (subsistema_id, nombre, descripcion, activo)
           VALUES ($1, $2, $3, TRUE) RETURNING id`,
          [subsistemaId, permiso.clase, `Operaciones de ${permiso.clase}.`]
        );
      }
      const claseId = clase.rows[0].id;
      const llave = `${permiso.subsistema}\u0000${permiso.clase}\u0000${permiso.metodo}`;

      if (!catalogoMetodos.has(llave)) {
        let metodo = await client.query(
          'SELECT id FROM metodo WHERE clase_id = $1 AND nombre = $2 ORDER BY id LIMIT 1',
          [claseId, permiso.metodo]
        );
        if (!metodo.rows[0]) {
          metodo = await client.query(
            `INSERT INTO metodo (clase_id, nombre, descripcion, activo)
             VALUES ($1, $2, $3, TRUE) RETURNING id`,
            [claseId, permiso.metodo, `Endpoint ${permiso.httpMethod} ${permiso.path}.`]
          );
        }
        catalogoMetodos.set(llave, metodo.rows[0].id);
      }
    }

    const creados = [];
    for (const empresa of empresas.rows) {
      const perfiles = new Map();
      for (const perfil of PERFILES) {
        perfiles.set(
          perfil.nombre,
          await obtenerOCrearPerfil(client, empresa.id, perfil)
        );
      }

      const adminUser = await client.query(
        `SELECT id FROM usuario
         WHERE empresa_id = $1 AND username = 'admin'`,
        [empresa.id]
      );
      if (adminUser.rows[0]) {
        await client.query(
          `INSERT INTO usuario_perfil (usuario_id, perfil_id)
           VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [adminUser.rows[0].id, perfiles.get('ADMIN')]
        );
      }

      for (const opcion of OPCIONES_SEGURIDAD) {
        const opcionId = opcionIds.get(opcion.nombre);
        for (const nombrePerfil of opcion.perfiles) {
          await client.query(
            `INSERT INTO permiso_opcion (perfil_id, opcion_id)
             VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [perfiles.get(nombrePerfil), opcionId]
          );
        }
      }

      for (const permiso of RUTAS_CON_PERMISO) {
        const llave = `${permiso.subsistema}\u0000${permiso.clase}\u0000${permiso.metodo}`;
        const metodoId = catalogoMetodos.get(llave);
        for (const nombrePerfil of permiso.perfiles) {
          await client.query(
            `INSERT INTO permiso_metodo (perfil_id, metodo_id)
             VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [perfiles.get(nombrePerfil), metodoId]
          );
        }
      }

      for (const demo of USUARIOS_DEMO) {
        const personaId = await obtenerOCrearPersona(client, empresa.id, demo);
        const usuarioId = await obtenerOCrearUsuario(
          client,
          empresa.id,
          perfiles.get(demo.perfil),
          demo,
          personaId
        );
        creados.push({
          empresaId: empresa.id,
          perfil: demo.perfil,
          username: demo.username,
          usuarioId,
        });
      }
    }

    return { empresas: empresas.rowCount, usuariosDemo: creados };
  });

  console.log('Seed de seguridad completado.');
  console.log(resumen);
}

seedSeguridad()
  .catch((error) => {
    console.error('Fallo al crear el catalogo y los roles de seguridad:', error.message);
    process.exitCode = 1;
  })
  .finally(closePool);
