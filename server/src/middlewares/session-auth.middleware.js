import { pool } from '../config/db.js';
import { estaBloqueado } from '../services/auth-lockout.js';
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
      `SELECT id, empresa_id, persona_id, username, activo, debe_cambiar_clave, bloqueado_hasta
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

    if (estaBloqueado(usuario.bloqueado_hasta)) {
      return res.status(401).json({
        ok: false,
        code: 'USUARIO_BLOQUEADO',
        message: 'Tu usuario está bloqueado temporalmente. Intenta más tarde.',
      });
    }

    req.usuario = usuario;

    // La identidad SIEMPRE sale del token firmado; nunca de cabeceras del cliente.
    const rutaActual = String(req.originalUrl || req.url || '').split('?')[0];
    const rutasPermitidasSinCambiarClave = new Set([
      '/api/auth/me',
      '/api/auth/cambiar-clave',
      '/api/auth/logout',
      '/api/auth/refresh',
    ]);
    const esRutaDeSesionPermitida =
      rutasPermitidasSinCambiarClave.has(rutaActual);

    if (usuario.debe_cambiar_clave && !esRutaDeSesionPermitida) {
      return res.status(403).json({
        ok: false,
        code: 'DEBE_CAMBIAR_CLAVE',
        message:
          'Debes cambiar tu clave antes de continuar usando el sistema.',
      });
    }

    req.headers['x-usuario-id'] = String(usuario.id);
    req.headers['x-empresa-id'] = String(usuario.empresa_id);

    const segmentosRuta = rutaActual.split('/');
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
