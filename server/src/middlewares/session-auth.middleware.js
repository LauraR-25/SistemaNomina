import { pool } from '../config/db.js';
import { verificarTokenSesion } from '../services/token-sesion.service.js';

const OPCION_POR_RUTA = {
  '/catalogos': 'CATALOGOS',
  '/rrhh': 'RRHH',
  '/conceptos': 'CONCEPTOS',
  '/nomina': 'NOMINA',
  '/prestamos': 'PRESTAMOS',
  '/seguridad': 'SEGURIDAD',
};

function bearer(req) {
  const encabezado = String(req.headers.authorization || '').trim();
  if (!encabezado.toLowerCase().startsWith('bearer ')) return null;
  return encabezado.slice(7).trim() || null;
}

export async function verificarSesionFirmada(req, res, next) {
  const token = bearer(req);
  const contenido = verificarTokenSesion(token);
  if (!contenido) {
    return res.status(401).json({
      ok: false,
      message: 'Sesión inválida o expirada. Vuelve a iniciar sesión.',
    });
  }

  try {
    const usuarioRes = await pool.query(
      `SELECT id, empresa_id, persona_id, username, activo
       FROM usuario
       WHERE id = $1 AND empresa_id = $2
       LIMIT 1`,
      [contenido.sub, contenido.empresaId]
    );
    if (!usuarioRes.rows[0] || !usuarioRes.rows[0].activo) {
      return res.status(401).json({
        ok: false,
        message: 'El usuario no existe, está inactivo o cambió de empresa.',
      });
    }

    const usuario = usuarioRes.rows[0];
    req.usuario = usuario;

    const empresaHeader = req.headers['x-empresa-id'];
    if (empresaHeader && String(empresaHeader) !== String(usuario.empresa_id)) {
      return res.status(403).json({
        ok: false,
        message: 'La empresa indicada no coincide con la sesión autenticada.',
      });
    }

    req.headers['x-usuario-id'] = String(usuario.id);
    req.headers['x-empresa-id'] = String(usuario.empresa_id);

    const segmentosRuta = String(req.originalUrl || req.url || '')
      .split('?')[0]
      .split('/');
    const entrada = Object.entries(OPCION_POR_RUTA)
      .find(([prefijo]) => segmentosRuta.includes(prefijo.slice(1)));

    if (entrada) {
      const permisoRes = await pool.query(
        `SELECT EXISTS(
           SELECT 1
           FROM usuario_perfil up
           INNER JOIN perfil pf ON pf.id = up.perfil_id
           INNER JOIN permiso_opcion po ON po.perfil_id = pf.id
           INNER JOIN opcion o ON o.id = po.opcion_id
           WHERE up.usuario_id = $1
             AND pf.activo = TRUE
             AND o.activo = TRUE
             AND o.nombre = $2
         ) AS permitido`,
        [usuario.id, entrada[1]]
      );
      if (!permisoRes.rows[0]?.permitido) {
        return res.status(403).json({
          ok: false,
          message: `No tienes permiso para acceder al módulo ${entrada[1]}.`,
        });
      }
    }

    next();
  } catch (error) {
    next(error);
  }
}
