import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  crearMapaPermisosMetodos,
  crearMiddlewareRequerirMetodo,
  crearMiddlewareRequerirMetodoDeRuta,
  tienePermisoMetodo,
} from '../middlewares/metodo-permission.middleware.js';
import {
  buscarRutaConPermiso,
  RUTAS_CON_PERMISO,
} from './permission-routes.js';

const PERFILES = ['ADMIN', 'RRHH', 'CONTADOR', 'USUARIO'];
const ROUTERS = [
  ['../routes/catalogos-tenant.routes.js', '/catalogos'],
  ['../routes/rrhh-contratos.routes.js', '/rrhh'],
  ['../routes/conceptos-novedades-ley.routes.js', '/conceptos'],
  ['../routes/nomina-recibos.routes.js', '/nomina'],
  ['../routes/prestamos.routes.js', '/prestamos'],
  ['../routes/seguridad-rbac.routes.js', '/seguridad'],
  ['../routes/mis.routes.js', '/mis'],
];

function leerRutasRegistradas() {
  return ROUTERS.flatMap(([archivo, prefijo]) => {
    const texto = readFileSync(new URL(archivo, import.meta.url), 'utf8');
    const rutas = [];
    const expresion = /router\.(get|post|put|patch|delete)\(\s*['"]([^'"]+)['"]/g;
    for (const coincidencia of texto.matchAll(expresion)) {
      const rutaLocal = coincidencia[2] === '/' ? '' : coincidencia[2];
      rutas.push({
        httpMethod: coincidencia[1].toUpperCase(),
        path: `${prefijo}${rutaLocal}`,
      });
    }
    return rutas;
  });
}

function middlewareResultado(middleware, perfilIds, autenticado = true) {
  let status = 200;
  let continuo = false;
  const res = {
    locals: {},
    status(codigo) {
      status = codigo;
      return this;
    },
    json() {
      return this;
    },
  };
  middleware(
    {
      usuario: autenticado ? { id: 'usuario-prueba' } : null,
      perfilIds,
    },
    res,
    () => {
      continuo = true;
    }
  );
  return { status, continuo };
}

test('cada ruta protegida registrada tiene exactamente una regla', () => {
  const registradas = leerRutasRegistradas();
  const clavesReglas = RUTAS_CON_PERMISO.map(
    ({ httpMethod, path }) => `${httpMethod} ${path}`
  );
  const clavesRegistradas = registradas.map(
    ({ httpMethod, path }) => `${httpMethod} ${path}`
  );

  assert.equal(new Set(clavesReglas).size, clavesReglas.length);
  const faltantes = clavesRegistradas.filter((clave) => !clavesReglas.includes(clave));
  const sinRuta = clavesReglas.filter((clave) => !clavesRegistradas.includes(clave));
  assert.deepEqual({ faltantes, sinRuta }, { faltantes: [], sinRuta: [] });
  assert.deepEqual(
    [...clavesReglas].sort(),
    [...clavesRegistradas].sort()
  );

  for (const ruta of registradas) {
    const pathReal = ruta.path.replace(/:[^/]+/g, 'valor-prueba');
    assert.equal(
      buscarRutaConPermiso(ruta.httpMethod, pathReal)?.httpMethod,
      ruta.httpMethod,
      `${ruta.httpMethod} ${ruta.path} no está configurada`
    );
  }
});

test('cada permiso respeta la matriz por perfil y admite perfiles combinados', () => {
  const idPorPerfil = new Map(PERFILES.map((perfil, index) => [perfil, index + 1]));
  const filas = RUTAS_CON_PERMISO.flatMap((ruta) =>
    ruta.perfiles.map((perfil) => ({
      subsistema: ruta.subsistema,
      clase: ruta.clase,
      metodo: ruta.metodo,
      perfil_id: idPorPerfil.get(perfil),
    }))
  );
  const mapa = crearMapaPermisosMetodos(filas);

  for (const ruta of RUTAS_CON_PERMISO) {
    for (const perfil of PERFILES) {
      const perfilId = idPorPerfil.get(perfil);
      const esperado = ruta.perfiles.includes(perfil);
      assert.equal(
        tienePermisoMetodo(mapa, { ...ruta, perfilIds: [perfilId] }),
        esperado,
        `${perfil} ${esperado ? 'debe' : 'no debe'} acceder a ${ruta.httpMethod} ${ruta.path}`
      );

      const middleware = crearMiddlewareRequerirMetodoDeRuta(() => mapa);
      assert.deepEqual(
        middlewareResultado(
          (req, res, next) =>
            middleware(
              {
                ...req,
                method: ruta.httpMethod,
                originalUrl: `/api${ruta.path.replace(/:[^/]+/g, 'valor-prueba')}`,
              },
              res,
              next
            ),
          [perfilId]
        ),
        { status: esperado ? 200 : 403, continuo: esperado }
      );
    }

    const perfilesConPermiso = ruta.perfiles.map((perfil) =>
      idPorPerfil.get(perfil)
    );
    if (perfilesConPermiso.length > 1) {
      assert.equal(
        tienePermisoMetodo(mapa, { ...ruta, perfilIds: perfilesConPermiso }),
        true,
        `La unión de perfiles debe conceder ${ruta.httpMethod} ${ruta.path}`
      );
    }
  }
});


test('reglas de negocio clave: RRHH registra y aprueba novedades/horas; contador no crea registros', () => {
  const idPorPerfil = new Map(PERFILES.map((perfil, index) => [perfil, index + 1]));
  const mapa = crearMapaPermisosMetodos(
    RUTAS_CON_PERMISO.flatMap((ruta) =>
      ruta.perfiles.map((perfil) => ({
        subsistema: ruta.subsistema,
        clase: ruta.clase,
        metodo: ruta.metodo,
        perfil_id: idPorPerfil.get(perfil),
      }))
    )
  );
  const casos = [
    { metodo: 'GET', path: '/conceptos/novedades', perfil: 'CONTADOR', esperado: true },
    { metodo: 'POST', path: '/conceptos/novedades', perfil: 'CONTADOR', esperado: false },
    { metodo: 'PATCH', path: '/conceptos/novedades/:id/estado', perfil: 'CONTADOR', esperado: true },
    { metodo: 'POST', path: '/conceptos/horas', perfil: 'CONTADOR', esperado: false },
    { metodo: 'PATCH', path: '/conceptos/horas/:id/estado', perfil: 'RRHH', esperado: true },
    { metodo: 'POST', path: '/prestamos', perfil: 'CONTADOR', esperado: false },
    { metodo: 'PATCH', path: '/prestamos/cuotas/:id', perfil: 'CONTADOR', esperado: true },
  ];

  for (const caso of casos) {
    const ruta = RUTAS_CON_PERMISO.find(
      (item) => item.httpMethod === caso.metodo && item.path === caso.path
    );
    assert.ok(ruta, `Falta regla ${caso.metodo} ${caso.path}`);
    assert.equal(
      tienePermisoMetodo(mapa, { ...ruta, perfilIds: [idPorPerfil.get(caso.perfil)] }),
      caso.esperado,
      `${caso.perfil} ${caso.metodo} ${caso.path}`
    );
  }
});
test('una ruta no autenticada obtiene 401 antes de comprobar perfiles', () => {
  const ruta = RUTAS_CON_PERMISO[0];
  const middleware = crearMiddlewareRequerirMetodo(
    ruta.subsistema,
    ruta.clase,
    ruta.metodo,
    () => new Map()
  );

  assert.deepEqual(middlewareResultado(middleware, [], false), {
    status: 401,
    continuo: false,
  });
});
