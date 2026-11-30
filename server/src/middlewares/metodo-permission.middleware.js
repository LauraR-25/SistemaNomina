import { pool } from '../config/db.js';
import { buscarRutaConPermiso } from '../security/permission-routes.js';

const SEPARADOR = '\u0000';
let permisosPorMetodo = new Map();

function claveMetodo(subsistema, clase, metodo) {
  return [subsistema, clase, metodo].join(SEPARADOR);
}

export function crearMapaPermisosMetodos(filas) {
  const mapa = new Map();

  for (const fila of filas) {
    const clave = claveMetodo(fila.subsistema, fila.clase, fila.metodo);
    if (!mapa.has(clave)) mapa.set(clave, new Set());
    mapa.get(clave).add(String(fila.perfil_id));
  }

  return mapa;
}

export async function recargarMapaPermisosMetodos(cliente = pool) {
  permisosPorMetodo = new Map();
  const resultado = await cliente.query(
    `SELECT DISTINCT
       s.nombre AS subsistema,
       c.nombre AS clase,
       m.nombre AS metodo,
       pm.perfil_id
     FROM permiso_metodo pm
     INNER JOIN perfil pf ON pf.id = pm.perfil_id AND pf.activo = TRUE
     INNER JOIN metodo m ON m.id = pm.metodo_id AND m.activo = TRUE
     INNER JOIN clase c ON c.id = m.clase_id AND c.activo = TRUE
     INNER JOIN subsistema s ON s.id = c.subsistema_id AND s.activo = TRUE`
  );
  permisosPorMetodo = crearMapaPermisosMetodos(resultado.rows);
  return permisosPorMetodo.size;
}

export function tienePermisoMetodo(
  mapa,
  { subsistema, clase, metodo, perfilIds = [] }
) {
  const permitidos = mapa.get(claveMetodo(subsistema, clase, metodo));
  return Boolean(
    permitidos &&
      perfilIds.some((perfilId) => permitidos.has(String(perfilId)))
  );
}

export function crearMiddlewareRequerirMetodo(
  subsistema,
  clase,
  metodo,
  obtenerMapa = () => permisosPorMetodo
) {
  return (req, res, next) => {
    if (!req.usuario?.id) {
      return res.status(401).json({
        ok: false,
        message: 'Debes iniciar sesión para acceder a este recurso.',
      });
    }

    if (
      !tienePermisoMetodo(obtenerMapa(), {
        subsistema,
        clase,
        metodo,
        perfilIds: req.perfilIds ?? [],
      })
    ) {
      res.locals.codigoDenegacion = 'PERMISO_METODO_REQUERIDO';
      return res.status(403).json({
        ok: false,
        code: 'PERMISO_METODO_REQUERIDO',
        message: `No tienes permiso para ejecutar ${clase}.${metodo}.`,
      });
    }

    req.metodoAutorizado = { subsistema, clase, metodo };
    return next();
  };
}

export function requerirMetodo(subsistema, clase, metodo) {
  return crearMiddlewareRequerirMetodo(subsistema, clase, metodo);
}

export function crearMiddlewareRequerirMetodoDeRuta(
  obtenerMapa = () => permisosPorMetodo
) {
  return function verificarPermisoDeRuta(req, res, next) {
    const ruta = new URL(req.originalUrl || req.url, 'http://localhost').pathname;
    const rutaApi = ruta.startsWith('/api/') ? ruta.slice(4) : ruta;
    const permiso = buscarRutaConPermiso(req.method, rutaApi);

    if (!permiso) {
      res.locals.codigoDenegacion = 'RUTA_SIN_PERMISO_CONFIGURADO';
      return res.status(403).json({
        ok: false,
        code: 'RUTA_SIN_PERMISO_CONFIGURADO',
        message: 'La ruta no tiene una regla de autorización configurada.',
      });
    }

    return crearMiddlewareRequerirMetodo(
      permiso.subsistema,
      permiso.clase,
      permiso.metodo,
      obtenerMapa
    )(req, res, next);
  };
}

export const requerirMetodoDeRuta = crearMiddlewareRequerirMetodoDeRuta();
