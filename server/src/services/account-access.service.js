import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import { revocarSesionesUsuario } from './refresh-token.service.js';
import {
  configuracionCorreo,
  enviarEnlaceVerificacionCuenta,
  enviarEnlaceRestablecimiento,
} from './mailer.service.js';

const MENSAJE_SOLICITUD_REGISTRO =
  'Si los datos corresponden a una persona activa y la solicitud puede procesarse, recibirás un correo para verificar la dirección antes de enviarla a aprobación. Revisa Spam; si ya enviaste la solicitud y no llegó el enlace, vuelve a enviarla para solicitar otro.';
const MENSAJE_RESTABLECIMIENTO =
  'Si los datos coinciden con una cuenta activa, recibirás un enlace para restablecer la contraseña.';

function fallar(status, mensaje) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function minutosRestablecimiento(env = process.env) {
  const minutos = Number(env.PASSWORD_RESET_TTL_MINUTES);
  return Number.isInteger(minutos) && minutos >= 5 && minutos <= 60
    ? minutos
    : 20;
}

function minutosVerificacionCuenta(env = process.env) {
  const minutos = Number(env.ACCOUNT_EMAIL_VERIFICATION_TTL_MINUTES);
  return Number.isInteger(minutos) && minutos >= 5 && minutos <= 60
    ? minutos
    : 30;
}

async function enTransaccion(db, callback) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const resultado = await callback(client);
    await client.query('COMMIT');
    return resultado;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function solicitarRestablecimiento(datos, dependencias = {}) {
  const db = dependencias.pool ?? pool;
  const env = dependencias.env ?? process.env;
  const puedeEnviarCorreo = dependencias.configuracionCorreo ?? configuracionCorreo;
  const enviarCorreo = dependencias.enviarCorreo ?? enviarEnlaceRestablecimiento;

  if (!puedeEnviarCorreo(env)) {
    throw fallar(
      503,
      'La recuperación por correo no está configurada. Contacta al administrador.'
    );
  }

  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(token);
  const minutos = minutosRestablecimiento(env);
  const usuario = await enTransaccion(db, async (client) => {
    const encontrado = await client.query(
      `SELECT u.id, p.email
       FROM usuario u
       INNER JOIN empresa e ON e.id = u.empresa_id
       INNER JOIN persona p ON p.id = u.persona_id
       WHERE lower(u.username) = lower($1)
         AND upper(e.rif) = upper($2)
         AND lower(p.email) = lower($3)
         AND e.activo = TRUE
         AND u.activo = TRUE
         AND p.estado = 'ACTIVO'
       LIMIT 2
       FOR UPDATE OF u`,
      [datos.username, datos.empresa, datos.email]
    );

    if (encontrado.rows.length !== 1) return null;

    const limiteRes = await client.query(
      `SELECT COUNT(*) AS total
       FROM token_restauracion_clave
       WHERE usuario_id = $1
         AND creado_en > now() - interval '1 hour'`,
      [encontrado.rows[0].id]
    );
    if (Number(limiteRes.rows[0]?.total ?? 0) >= 3) return null;

    await client.query(
      `UPDATE token_restauracion_clave
       SET usado_en = COALESCE(usado_en, now())
       WHERE usuario_id = $1 AND usado_en IS NULL`,
      [encontrado.rows[0].id]
    );
    await client.query(
      `DELETE FROM token_restauracion_clave
       WHERE usuario_id = $1
         AND (expira_en < now() - interval '1 day'
           OR (usado_en IS NOT NULL AND usado_en < now() - interval '7 days'))`,
      [encontrado.rows[0].id]
    );
    await client.query(
      `INSERT INTO token_restauracion_clave
         (usuario_id, token_hash, expira_en, ip)
       VALUES ($1, $2, now() + ($3 * interval '1 minute'), $4)`,
      [encontrado.rows[0].id, tokenHash, minutos, datos.ip ?? null]
    );
    return { usuarioId: encontrado.rows[0].id, email: encontrado.rows[0].email };
  });

  if (usuario) {
    try {
      await enviarCorreo(
        { to: usuario.email, token, minutos },
        env
      );
    } catch (error) {
      await db.query(
        'DELETE FROM token_restauracion_clave WHERE token_hash = $1',
        [tokenHash]
      );
      const envioError = fallar(
        503,
        'No se pudo enviar el correo. Inténtalo más tarde o contacta al administrador.'
      );
      envioError.cause = error;
      throw envioError;
    }
  }

  return { message: MENSAJE_RESTABLECIMIENTO };
}

export async function restablecerConToken(datos, dependencias = {}) {
  const db = dependencias.pool ?? pool;
  const tokenHash = hashToken(datos.token);
  const passwordHash = await bcrypt.hash(datos.nueva, 10);
  const resultado = await enTransaccion(db, async (client) => {
    const encontrado = await client.query(
      `SELECT tr.id, tr.usuario_id, tr.expira_en, tr.usado_en, u.activo
       FROM token_restauracion_clave tr
       INNER JOIN usuario u ON u.id = tr.usuario_id
       WHERE tr.token_hash = $1
       FOR UPDATE OF tr, u`,
      [tokenHash]
    );
    const registro = encontrado.rows[0];
    if (!registro || registro.usado_en || new Date(registro.expira_en) <= new Date()) {
      return { error: 'El enlace no es válido o ya venció. Solicita uno nuevo.' };
    }
    if (!registro.activo) {
      return { error: 'La cuenta está inactiva. Contacta al administrador.' };
    }

    await client.query(
      `UPDATE usuario
       SET password_hash = $1,
           debe_cambiar_clave = FALSE,
           intentos_fallidos = 0,
           bloqueado_hasta = NULL,
           updated_at = now()
       WHERE id = $2`,
      [passwordHash, registro.usuario_id]
    );
    await client.query(
      `UPDATE token_restauracion_clave
       SET usado_en = COALESCE(usado_en, now())
       WHERE usuario_id = $1 AND usado_en IS NULL`,
      [registro.usuario_id]
    );
    await revocarSesionesUsuario(registro.usuario_id, client);
    return { ok: true };
  });

  if (resultado.error) throw fallar(400, resultado.error);
  return { message: 'Contraseña restablecida. Ya puedes iniciar sesión.' };
}

export async function solicitarCuenta(datos, dependencias = {}) {
  const db = dependencias.pool ?? pool;
  const env = dependencias.env ?? process.env;
  const puedeEnviarCorreo = dependencias.configuracionCorreo ?? configuracionCorreo;
  const enviarCorreo = dependencias.enviarCorreo ?? enviarEnlaceVerificacionCuenta;
  if (!puedeEnviarCorreo(env)) {
    throw fallar(
      503,
      'La verificación por correo no está configurada. Contacta al administrador.'
    );
  }

  const passwordHash = await bcrypt.hash(datos.password, 10);
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(token);
  const minutos = minutosVerificacionCuenta(env);
  let solicitudCreada = null;

  try {
    solicitudCreada = await enTransaccion(db, async (client) => {
      const persona = await client.query(
        `SELECT p.id, p.email, e.id AS empresa_id
         FROM empresa e
         INNER JOIN persona p ON p.empresa_id = e.id
         WHERE upper(e.rif) = upper($1)
           AND upper(p.cedula) = upper($2)
           AND lower(p.email) = lower($3)
           AND p.estado = 'ACTIVO'
           AND e.activo = TRUE
         LIMIT 2
         FOR UPDATE OF p`,
        [datos.empresa, datos.cedula, datos.email]
      );
      if (persona.rows.length !== 1) return false;
      const registroPersona = persona.rows[0];
      await client.query(
        `UPDATE solicitud_cuenta
         SET estado = 'EXPIRADA', password_hash = NULL
         WHERE empresa_id = $1
           AND estado IN ('PENDIENTE', 'POR_VERIFICAR')
           AND expira_en <= now()`,
        [registroPersona.empresa_id]
      );

      const existente = await client.query(
        `SELECT id
         FROM usuario
         WHERE empresa_id = $1
           AND (lower(username) = lower($2) OR persona_id = $3)
         LIMIT 1`,
        [registroPersona.empresa_id, datos.username, registroPersona.id]
      );
      if (existente.rows[0]) return false;

      const solicitudExistente = await client.query(
        `SELECT id, persona_id, estado
         FROM solicitud_cuenta
         WHERE empresa_id = $1
           AND estado IN ('PENDIENTE', 'POR_VERIFICAR')
           AND (lower(username) = lower($2) OR persona_id = $3)
         ORDER BY CASE WHEN persona_id = $3 THEN 0 ELSE 1 END
         LIMIT 1
         FOR UPDATE`,
        [registroPersona.empresa_id, datos.username, registroPersona.id]
      );
      const solicitudPendiente = solicitudExistente.rows[0];
      if (solicitudPendiente) {
        if (
          solicitudPendiente.persona_id !== registroPersona.id ||
          solicitudPendiente.estado !== 'POR_VERIFICAR'
        ) {
          return null;
        }

        await client.query(
          `UPDATE solicitud_cuenta
           SET username = $2, password_hash = $3,
               expira_en = now() + interval '7 days'
           WHERE id = $1`,
          [solicitudPendiente.id, datos.username, passwordHash]
        );
        await client.query(
          `UPDATE token_verificacion_cuenta
           SET usado_en = COALESCE(usado_en, now())
           WHERE solicitud_id = $1 AND usado_en IS NULL`,
          [solicitudPendiente.id]
        );
        await client.query(
          `INSERT INTO token_verificacion_cuenta
             (solicitud_id, token_hash, expira_en, ip)
           VALUES ($1, $2, now() + ($3 * interval '1 minute'), $4)`,
          [solicitudPendiente.id, tokenHash, minutos, datos.ip ?? null]
        );
        return {
          id: solicitudPendiente.id,
          email: registroPersona.email,
        };
      }

      const solicitudInsertada = await client.query(
        `INSERT INTO solicitud_cuenta
           (empresa_id, persona_id, username, password_hash, estado)
         VALUES ($1, $2, $3, $4, 'POR_VERIFICAR')
         RETURNING id`,
        [
          registroPersona.empresa_id,
          registroPersona.id,
          datos.username,
          passwordHash,
        ]
      );
      await client.query(
        `INSERT INTO token_verificacion_cuenta
           (solicitud_id, token_hash, expira_en, ip)
         VALUES ($1, $2, now() + ($3 * interval '1 minute'), $4)`,
        [solicitudInsertada.rows[0].id, tokenHash, minutos, datos.ip ?? null]
      );
      return {
        id: solicitudInsertada.rows[0].id,
        email: registroPersona.email,
      };
    });

    if (solicitudCreada) {
      try {
        await enviarCorreo(
          { to: solicitudCreada.email, token, minutos },
          env
        );
      } catch (error) {
        await enTransaccion(db, async (client) => {
          await client.query(
            `UPDATE solicitud_cuenta
             SET estado = 'EXPIRADA', password_hash = NULL
             WHERE id = $1 AND estado = 'POR_VERIFICAR'`,
            [solicitudCreada.id]
          );
          await client.query(
            'DELETE FROM token_verificacion_cuenta WHERE solicitud_id = $1',
            [solicitudCreada.id]
          );
        });
        const envioError = fallar(
          503,
          'No se pudo enviar el correo de verificación. Inténtalo más tarde o contacta al administrador.'
        );
        envioError.cause = error;
        throw envioError;
      }
    }

    return { message: MENSAJE_SOLICITUD_REGISTRO };
  } catch (error) {
    if (error.code === '23505') {
      return { message: MENSAJE_SOLICITUD_REGISTRO };
    }
    throw error;
  }
}

export async function confirmarCorreoCuenta(datos, dependencias = {}) {
  const db = dependencias.pool ?? pool;
  const tokenHash = hashToken(datos.token);
  const resultado = await enTransaccion(db, async (client) => {
    const encontrado = await client.query(
      `SELECT tv.id AS token_id, tv.expira_en AS token_expira_en, tv.usado_en,
              sc.id AS solicitud_id, sc.estado, sc.expira_en AS solicitud_expira_en
       FROM token_verificacion_cuenta tv
       INNER JOIN solicitud_cuenta sc ON sc.id = tv.solicitud_id
       WHERE tv.token_hash = $1
       FOR UPDATE OF tv, sc`,
      [tokenHash]
    );
    const registro = encontrado.rows[0];
    if (
      !registro ||
      registro.usado_en ||
      registro.estado !== 'POR_VERIFICAR' ||
      new Date(registro.token_expira_en) <= new Date() ||
      new Date(registro.solicitud_expira_en) <= new Date()
    ) {
      return { valido: false };
    }

    await client.query(
      `UPDATE token_verificacion_cuenta
       SET usado_en = now()
       WHERE id = $1`,
      [registro.token_id]
    );
    await client.query(
      `UPDATE solicitud_cuenta
       SET estado = 'PENDIENTE', correo_verificado_en = now()
       WHERE id = $1`,
      [registro.solicitud_id]
    );
    return { valido: true };
  });

  if (!resultado.valido) {
    throw fallar(400, 'El enlace no es válido o ya venció. Envía una solicitud nueva.');
  }
  return {
    message: 'Correo verificado. La solicitud quedó pendiente de aprobación de RR. HH.',
  };
}

export async function listarSolicitudesCuenta(empresaId, cliente = pool) {
  await cliente.query(
    `UPDATE solicitud_cuenta
     SET estado = 'EXPIRADA', password_hash = NULL
     WHERE empresa_id = $1
       AND estado IN ('PENDIENTE', 'POR_VERIFICAR')
       AND expira_en <= now()`,
    [empresaId]
  );
  const resultado = await cliente.query(
    `SELECT sc.id, sc.username, sc.creado_en, sc.expira_en,
            p.id AS persona_id, p.cedula, p.primer_nombre, p.primer_apellido,
            p.email
     FROM solicitud_cuenta sc
     INNER JOIN persona p ON p.id = sc.persona_id
     WHERE sc.empresa_id = $1 AND sc.estado = 'PENDIENTE'
     ORDER BY sc.creado_en ASC`,
    [empresaId]
  );
  return resultado.rows;
}

export async function aprobarSolicitudCuenta(
  solicitudId,
  empresaId,
  revisorId,
  db = pool
) {
  return enTransaccion(db, async (client) => {
    const resultado = await client.query(
      `SELECT id, empresa_id, persona_id, username, password_hash, estado, expira_en
       FROM solicitud_cuenta
       WHERE id = $1 AND empresa_id = $2
       FOR UPDATE`,
      [solicitudId, empresaId]
    );
    const solicitud = resultado.rows[0];
    if (!solicitud) throw fallar(404, 'La solicitud no existe.');
    if (solicitud.estado !== 'PENDIENTE') {
      throw fallar(409, 'La solicitud ya fue atendida.');
    }
    if (new Date(solicitud.expira_en) <= new Date() || !solicitud.password_hash) {
      await client.query(
        `UPDATE solicitud_cuenta
         SET estado = 'EXPIRADA', password_hash = NULL
         WHERE id = $1`,
        [solicitudId]
      );
      return { expirada: true };
    }

    const empresa = await client.query(
      `SELECT id FROM empresa WHERE id = $1 AND activo = TRUE FOR UPDATE`,
      [empresaId]
    );
    if (!empresa.rows[0]) throw fallar(409, 'La empresa ya no está activa.');

    const persona = await client.query(
      `SELECT id FROM persona
       WHERE id = $1 AND empresa_id = $2 AND estado = 'ACTIVO'
       FOR UPDATE`,
      [solicitud.persona_id, empresaId]
    );
    if (!persona.rows[0]) throw fallar(409, 'La persona ya no está activa en esta empresa.');

    const duplicado = await client.query(
      `SELECT id FROM usuario
       WHERE empresa_id = $1
         AND (lower(username) = lower($2) OR persona_id = $3)
       LIMIT 1`,
      [empresaId, solicitud.username, solicitud.persona_id]
    );
    if (duplicado.rows[0]) {
      throw fallar(409, 'La persona o el usuario ya tiene una cuenta.');
    }

    const perfil = await client.query(
      `SELECT id FROM perfil
       WHERE (empresa_id = $1 OR empresa_id IS NULL)
         AND nombre_perfil = 'USUARIO' AND activo = TRUE
       ORDER BY CASE WHEN empresa_id = $1 THEN 0 ELSE 1 END, id
       LIMIT 1`,
      [empresaId]
    );
    if (!perfil.rows[0]) {
      throw fallar(409, 'No está configurado el perfil USUARIO. Ejecuta el seed de seguridad.');
    }

    const usuario = await client.query(
      `INSERT INTO usuario (
         empresa_id, persona_id, username, password_hash, activo,
         debe_cambiar_clave, intentos_fallidos
       )
       VALUES ($1, $2, $3, $4, TRUE, TRUE, 0)
       RETURNING id, username`,
      [empresaId, solicitud.persona_id, solicitud.username, solicitud.password_hash]
    );
    await client.query(
      `INSERT INTO usuario_perfil (usuario_id, perfil_id)
       VALUES ($1, $2)`,
      [usuario.rows[0].id, perfil.rows[0].id]
    );
    await client.query(
      `UPDATE solicitud_cuenta
       SET estado = 'APROBADA', password_hash = NULL,
           revisado_por = $2, revisado_en = now()
       WHERE id = $1`,
      [solicitudId, revisorId]
    );
    return { expirada: false, usuario: usuario.rows[0] };
  }).then((resultado) => {
    if (resultado.expirada) {
      throw fallar(409, 'La solicitud venció. La persona debe enviar una solicitud nueva.');
    }
    return resultado.usuario;
  });
}

export async function rechazarSolicitudCuenta(
  solicitudId,
  empresaId,
  revisorId,
  db = pool
) {
  return enTransaccion(db, async (client) => {
    const resultado = await client.query(
      `UPDATE solicitud_cuenta
       SET estado = 'RECHAZADA', password_hash = NULL,
           revisado_por = $3, revisado_en = now()
       WHERE id = $1 AND empresa_id = $2 AND estado = 'PENDIENTE'
       RETURNING id`,
      [solicitudId, empresaId, revisorId]
    );
    if (!resultado.rows[0]) {
      throw fallar(409, 'La solicitud no existe o ya fue atendida.');
    }
    return { id: resultado.rows[0].id };
  });
}
