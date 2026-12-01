import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import { estaBloqueado, evaluarIntentoFallido } from './auth-lockout.js';
import { crearTokenSesion, duracionTokenSesion } from './token-sesion.service.js';
import {
  emitirRefreshToken,
  revocarFamiliaDeToken,
  revocarSesionesUsuario,
  rotarRefreshToken,
} from './refresh-token.service.js';

function fallar(status, mensaje) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

function armarSesion(user, perfiles, opciones, metodos = []) {
  const token = crearTokenSesion({
    usuarioId: user.usuario_id,
    empresaId: user.empresa_id,
  });

  return {
    usuario: {
      id: user.usuario_id,
      personaId: user.persona_id,
      username: user.username,
      nombreCompleto:
        [user.primer_nombre, user.primer_apellido].filter(Boolean).join(' ') ||
        user.username,
      debeCambiarClave: Boolean(user.debe_cambiar_clave),
    },
    empresa: {
      id: user.empresa_id,
      rif: user.rif,
      razonSocial: user.razon_social,
      nombreComercial: user.nombre_comercial,
      monedaCodigo: user.moneda_codigo,
    },
    perfiles,
    opciones,
    metodos,
    token,
    expiresIn: duracionTokenSesion(),
    expiresAt: Date.now() + duracionTokenSesion() * 1000,
  };
}

const SELECT_USUARIO_SESION = `
  SELECT
    u.id AS usuario_id,
    u.empresa_id,
    u.persona_id,
    u.username,
    u.activo,
    u.debe_cambiar_clave,
    u.bloqueado_hasta,
    e.razon_social,
    e.nombre_comercial,
    e.rif,
    e.moneda_codigo,
    p.primer_nombre,
    p.primer_apellido
  FROM usuario u
  INNER JOIN empresa e ON e.id = u.empresa_id
  LEFT JOIN persona p ON p.id = u.persona_id
  WHERE u.id = $1
  LIMIT 1`;

async function cargarUsuarioSesion(usuarioId, cliente = pool) {
  const res = await cliente.query(SELECT_USUARIO_SESION, [usuarioId]);
  return res.rows[0] || null;
}

async function cargarPerfilesOpciones(cliente, usuarioId, empresaId) {
  const perfilesRes = await cliente.query(
    `SELECT pf.id, pf.nombre_perfil, pf.descripcion
     FROM usuario_perfil up
     INNER JOIN perfil pf ON pf.id = up.perfil_id
     WHERE up.usuario_id = $1
       AND pf.activo = TRUE
       AND (pf.empresa_id = $2 OR pf.empresa_id IS NULL)`,
    [usuarioId, empresaId]
  );
  const perfilIds = perfilesRes.rows.map((row) => row.id);

  let opciones = [];
  let metodos = [];
  if (perfilIds.length > 0) {
    const opcionesRes = await cliente.query(
      `SELECT DISTINCT
         o.id,
         o.nombre,
         o.descripcion,
         o.orden,
         o.subsistema_id,
         s.nombre AS subsistema
       FROM permiso_opcion po
       INNER JOIN opcion o ON o.id = po.opcion_id
       INNER JOIN subsistema s ON s.id = o.subsistema_id
       WHERE po.perfil_id = ANY($1::int[])
         AND o.activo = TRUE
         AND s.activo = TRUE
       ORDER BY o.orden ASC, o.id ASC`,
      [perfilIds]
    );
    opciones = opcionesRes.rows;

    const metodosRes = await cliente.query(
      `SELECT DISTINCT
         s.nombre AS subsistema,
         c.nombre AS clase,
         m.nombre AS metodo
       FROM permiso_metodo pm
       INNER JOIN metodo m ON m.id = pm.metodo_id AND m.activo = TRUE
       INNER JOIN clase c ON c.id = m.clase_id AND c.activo = TRUE
       INNER JOIN subsistema s ON s.id = c.subsistema_id AND s.activo = TRUE
       WHERE pm.perfil_id = ANY($1::int[])
       ORDER BY s.nombre, c.nombre, m.nombre`,
      [perfilIds]
    );
    metodos = metodosRes.rows;
  }

  return { perfiles: perfilesRes.rows, opciones, metodos };
}

export async function autenticarUsuario({
  username,
  password,
  empresaId,
  empresaRif = null,
  ip = null,
  userAgent = null,
}, dependencias = {}) {
  const db = dependencias.pool ?? pool;
  const compararClave =
    dependencias.compararClave ?? ((clave, hash) => bcrypt.compare(clave, hash));
  const cargarAutorizacion =
    dependencias.cargarPerfilesOpciones ?? cargarPerfilesOpciones;
  const emitirRefresh = dependencias.emitirRefreshToken ?? emitirRefreshToken;
  const crearSesion = dependencias.armarSesion ?? armarSesion;

  if (!empresaId && !empresaRif) {
    return {
      ok: false,
      status: 400,
      code: 'EMPRESA_REQUERIDA',
      message: 'Debes indicar el RIF de la empresa para iniciar sesión.',
    };
  }

  const client = await db.connect();

  try {
    const params = [username];
    let sql = `
      SELECT
        u.id AS usuario_id,
        u.empresa_id,
        u.persona_id,
        u.username,
        u.password_hash,
        u.activo,
        u.debe_cambiar_clave,
        u.intentos_fallidos,
        u.bloqueado_hasta,
        e.razon_social,
        e.nombre_comercial,
        e.rif,
        e.moneda_codigo,
        p.primer_nombre,
        p.primer_apellido
      FROM usuario u
      INNER JOIN empresa e ON e.id = u.empresa_id
      LEFT JOIN persona p ON p.id = u.persona_id
      WHERE lower(u.username) = lower($1)
    `;

    if (empresaId) {
      sql += ' AND u.empresa_id = $2';
      params.push(empresaId);
    } else if (empresaRif) {
      sql += ' AND e.rif = $2';
      params.push(empresaRif);
    }

    const userResult = await client.query(sql, params);

    if (userResult.rows.length === 0) {
      return {
        ok: false,
        status: 401,
        message: 'Usuario o clave incorrectos.',
      };
    }

    if (userResult.rows.length > 1) {
      return {
        ok: false,
        status: 409,
        code: 'EMPRESA_REQUERIDA',
        message:
          'Ese usuario existe en más de una empresa. Indica el RIF de tu empresa para iniciar sesión.',
      };
    }

    const user = userResult.rows[0];

    if (!user.activo) {
      return {
        ok: false,
        status: 403,
        message: 'El usuario se encuentra inactivo.',
      };
    }

    if (estaBloqueado(user.bloqueado_hasta)) {
      return {
        ok: false,
        status: 423,
        message: 'El usuario está bloqueado temporalmente por intentos fallidos.',
      };
    }

    const passwordValida = await compararClave(password, user.password_hash);

    if (!passwordValida) {
      const intento = evaluarIntentoFallido({
        intentosFallidos: user.intentos_fallidos,
        bloqueadoHasta: user.bloqueado_hasta,
      });

      await client.query(
        `UPDATE usuario
         SET intentos_fallidos = $1,
             bloqueado_hasta = $2,
             updated_at = now()
         WHERE id = $3`,
        [intento.nuevosIntentos, intento.bloqueadoHasta, user.usuario_id]
      );

      return {
        ok: false,
        status: 401,
        message: 'Usuario o clave incorrectos.',
      };
    }

    await client.query(
      `UPDATE usuario
       SET intentos_fallidos = 0,
           bloqueado_hasta = NULL,
           ultimo_acceso = now(),
           updated_at = now()
       WHERE id = $1`,
      [user.usuario_id]
    );

    const { perfiles, opciones, metodos } = await cargarAutorizacion(
      client,
      user.usuario_id,
      user.empresa_id
    );

    const refresh = await emitirRefresh({
      usuarioId: user.usuario_id,
      ip,
      userAgent,
    });

    return {
      ok: true,
      status: 200,
      message: 'Autenticación exitosa.',
      sesion: crearSesion(user, perfiles, opciones, metodos),
      refresh,
    };
  } finally {
    client.release();
  }
}

export async function renovarSesion(token, meta = {}) {
  const rotacion = await rotarRefreshToken(token, meta);

  if (rotacion.estado === 'REUTILIZADO') {
    return {
      ok: false,
      status: 401,
      code: 'REFRESH_REUTILIZADO',
      message:
        'La sesión fue revocada por seguridad. Vuelve a iniciar sesión.',
    };
  }

  if (rotacion.estado !== 'OK') {
    return {
      ok: false,
      status: 401,
      code: 'REFRESH_INVALIDO',
      message: 'La sesión expiró. Vuelve a iniciar sesión.',
    };
  }

  const usuario = await cargarUsuarioSesion(rotacion.usuarioId);
  if (!usuario || !usuario.activo) {
    await revocarSesionesUsuario(rotacion.usuarioId);
    return {
      ok: false,
      status: 401,
      code: 'USUARIO_INACTIVO',
      message: 'El usuario ya no está disponible.',
    };
  }

  if (estaBloqueado(usuario.bloqueado_hasta)) {
    await revocarSesionesUsuario(rotacion.usuarioId);
    return {
      ok: false,
      status: 423,
      code: 'USUARIO_BLOQUEADO',
      message: 'El usuario está bloqueado. Vuelve a intentarlo más tarde.',
    };
  }

  const { perfiles, opciones, metodos } = await cargarPerfilesOpciones(
    pool,
    usuario.usuario_id,
    usuario.empresa_id
  );

  return {
    ok: true,
    status: 200,
    message: 'Sesión renovada.',
    sesion: armarSesion(usuario, perfiles, opciones, metodos),
    refresh: { token: rotacion.token, expiraEn: rotacion.expiraEn },
  };
}

export async function cerrarSesion(token) {
  await revocarFamiliaDeToken(token);
}

export async function cambiarClaveUsuario(usuarioId, { actual, nueva }, meta = {}) {
  const client = await pool.connect();

  try {
    const res = await client.query(
      'SELECT id, activo, password_hash FROM usuario WHERE id = $1',
      [usuarioId]
    );
    const usuario = res.rows[0];

    if (!usuario || !usuario.activo) {
      throw fallar(401, 'La sesión no es válida.');
    }

    const coincide = await bcrypt.compare(actual, usuario.password_hash);
    if (!coincide) {
      throw fallar(400, 'La clave actual no es correcta.');
    }

    if (actual === nueva) {
      throw fallar(400, 'La nueva clave debe ser distinta de la actual.');
    }

    const hash = await bcrypt.hash(nueva, 10);
    await client.query(
      `UPDATE usuario
       SET password_hash = $1,
           debe_cambiar_clave = FALSE,
           intentos_fallidos = 0,
           bloqueado_hasta = NULL,
           updated_at = now()
       WHERE id = $2`,
      [hash, usuarioId]
    );
  } finally {
    client.release();
  }

  await revocarSesionesUsuario(usuarioId);

  const usuario = await cargarUsuarioSesion(usuarioId);
  const { perfiles, opciones, metodos } = await cargarPerfilesOpciones(
    pool,
    usuarioId,
    usuario.empresa_id
  );
  const refresh = await emitirRefreshToken({
    usuarioId,
    ip: meta.ip ?? null,
    userAgent: meta.userAgent ?? null,
  });

  return {
    ok: true,
    sesion: armarSesion(usuario, perfiles, opciones, metodos),
    refresh,
  };
}

export async function obtenerMiPerfil(usuarioId) {
  const res = await pool.query(
    `SELECT
       u.id AS usuario_id,
       u.username,
       u.empresa_id,
       u.persona_id,
       u.ultimo_acceso,
       u.debe_cambiar_clave,
       p.cedula,
       p.rif AS persona_rif,
       p.primer_nombre,
       p.segundo_nombre,
       p.primer_apellido,
       p.segundo_apellido,
       p.fecha_nacimiento,
       p.sexo,
       p.estado_civil,
       p.nro_tlf,
       p.email,
       p.direccion,
       p.estado AS persona_estado,
       e.razon_social,
       e.nombre_comercial,
       e.rif,
       e.moneda_codigo
     FROM usuario u
     INNER JOIN empresa e ON e.id = u.empresa_id
     LEFT JOIN persona p ON p.id = u.persona_id
     WHERE u.id = $1
     LIMIT 1`,
    [usuarioId]
  );

  const row = res.rows[0];
  if (!row) throw fallar(404, 'No se encontró el perfil del usuario.');

  return {
    usuario: {
      id: row.usuario_id,
      username: row.username,
      personaId: row.persona_id,
      ultimoAcceso: row.ultimo_acceso,
      debeCambiarClave: Boolean(row.debe_cambiar_clave),
    },
    persona: row.persona_id
      ? {
          id: row.persona_id,
          cedula: row.cedula,
          rif: row.persona_rif,
          primerNombre: row.primer_nombre,
          segundoNombre: row.segundo_nombre,
          primerApellido: row.primer_apellido,
          segundoApellido: row.segundo_apellido,
          fechaNacimiento: row.fecha_nacimiento,
          sexo: row.sexo,
          estadoCivil: row.estado_civil,
          telefono: row.nro_tlf,
          email: row.email,
          direccion: row.direccion,
          estado: row.persona_estado,
        }
      : null,
    empresa: {
      id: row.empresa_id,
      rif: row.rif,
      razonSocial: row.razon_social,
      nombreComercial: row.nombre_comercial,
      monedaCodigo: row.moneda_codigo,
    },
  };
}
