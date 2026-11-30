import crypto from 'node:crypto';
import { pool, withTransaction } from '../config/db.js';

const DURACION_REFRESH_DEFECTO = 604800;
const NOMBRE_COOKIE = 'nomina_refresh';

export { NOMBRE_COOKIE };

export function duracionRefreshSegundos() {
  const valor = Number(process.env.AUTH_REFRESH_TTL_SECONDS);
  return Number.isFinite(valor) && valor > 0
    ? Math.floor(valor)
    : DURACION_REFRESH_DEFECTO;
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function generarToken() {
  return crypto.randomBytes(48).toString('base64url');
}

function limitarUserAgent(userAgent) {
  if (!userAgent) return null;
  return String(userAgent).slice(0, 255);
}

export async function emitirRefreshToken({
  usuarioId,
  familiaId = null,
  ip = null,
  userAgent = null,
}) {
  const token = generarToken();
  const familia = familiaId || crypto.randomUUID();
  const expiraEn = new Date(Date.now() + duracionRefreshSegundos() * 1000);

  const res = await pool.query(
    `INSERT INTO refresh_token (usuario_id, familia_id, token_hash, expira_en, ip, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, familia_id, expira_en`,
    [usuarioId, familia, hashToken(token), expiraEn, ip, limitarUserAgent(userAgent)]
  );

  return {
    token,
    id: res.rows[0].id,
    familiaId: res.rows[0].familia_id,
    expiraEn: res.rows[0].expira_en,
  };
}

export async function rotarRefreshToken(token, { ip = null, userAgent = null } = {}) {
  if (!token || typeof token !== 'string') return { estado: 'INVALIDO' };

  return withTransaction(async (client) => {
    const actualRes = await client.query(
      `SELECT id, usuario_id, familia_id, expira_en, revocado_en
       FROM refresh_token
       WHERE token_hash = $1
       FOR UPDATE`,
      [hashToken(token)]
    );
    const actual = actualRes.rows[0];

    if (!actual) return { estado: 'INVALIDO' };

    if (actual.revocado_en) {
      await client.query(
        `UPDATE refresh_token
         SET revocado_en = COALESCE(revocado_en, now())
         WHERE familia_id = $1`,
        [actual.familia_id]
      );
      return { estado: 'REUTILIZADO', usuarioId: actual.usuario_id };
    }

    if (new Date(actual.expira_en) <= new Date()) {
      await client.query(
        'UPDATE refresh_token SET revocado_en = now() WHERE id = $1',
        [actual.id]
      );
      return { estado: 'VENCIDO', usuarioId: actual.usuario_id };
    }

    const nuevoToken = generarToken();
    const expiraEn = new Date(Date.now() + duracionRefreshSegundos() * 1000);
    const nuevoRes = await client.query(
      `INSERT INTO refresh_token (usuario_id, familia_id, token_hash, expira_en, ip, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [
        actual.usuario_id,
        actual.familia_id,
        hashToken(nuevoToken),
        expiraEn,
        ip,
        limitarUserAgent(userAgent),
      ]
    );

    await client.query(
      `UPDATE refresh_token
       SET revocado_en = now(), reemplazado_por = $2
       WHERE id = $1`,
      [actual.id, nuevoRes.rows[0].id]
    );

    return {
      estado: 'OK',
      usuarioId: actual.usuario_id,
      token: nuevoToken,
      familiaId: actual.familia_id,
      expiraEn,
    };
  });
}

export async function revocarFamiliaDeToken(token, cliente = pool) {
  if (!token) return;
  await cliente.query(
    `UPDATE refresh_token
     SET revocado_en = COALESCE(revocado_en, now())
     WHERE familia_id = (
       SELECT familia_id FROM refresh_token WHERE token_hash = $1
     )`,
    [hashToken(token)]
  );
}

export async function revocarSesionesUsuario(usuarioId, cliente = pool) {
  if (!usuarioId) return;
  await cliente.query(
    `UPDATE refresh_token
     SET revocado_en = COALESCE(revocado_en, now())
     WHERE usuario_id = $1 AND revocado_en IS NULL`,
    [usuarioId]
  );
}

export async function limpiarTokensVencidos() {
  const res = await pool.query(
    `DELETE FROM refresh_token rt
     WHERE (
         rt.expira_en < now() - interval '1 day'
         OR (rt.revocado_en IS NOT NULL AND rt.revocado_en < now() - interval '7 days')
       )
       AND NOT EXISTS (
         SELECT 1 FROM refresh_token hijo WHERE hijo.reemplazado_por = rt.id
       )`
  );
  return res.rowCount;
}
