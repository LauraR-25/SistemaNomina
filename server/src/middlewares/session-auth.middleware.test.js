import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';

process.env.DATABASE_URL ??= 'postgres://test:test@localhost:5432/test';
process.env.AUTH_SECRET = crypto.randomBytes(32).toString('hex');
process.env.AUTH_ACCESS_TTL_SECONDS = '60';

const [{ crearMiddlewareSesionFirmada }, { crearTokenSesion }] =
  await Promise.all([
    import('./session-auth.middleware.js'),
    import('../services/token-sesion.service.js'),
  ]);

function respuestaFalsa() {
  return {
    statusCode: 200,
    body: null,
    locals: {},
    status(codigo) {
      this.statusCode = codigo;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

function request(token = null) {
  return {
    headers: token
      ? { authorization: `Bearer ${token}` }
      : {},
    originalUrl: '/api/rrhh/personas',
    url: '/api/rrhh/personas',
  };
}

async function ejecutarMiddleware(middleware, req) {
  const res = respuestaFalsa();
  let continuo = false;
  await middleware(req, res, () => {
    continuo = true;
  });
  return { req, res, continuo };
}

function crearDb(usuario) {
  return {
    async query(sql) {
      if (sql.includes('FROM usuario\n')) return { rows: usuario ? [usuario] : [] };
      if (sql.includes('SELECT EXISTS(')) return { rows: [{ permitido: true }] };
      if (sql.includes('FROM usuario_perfil up')) {
        return { rows: [{ id: 'perfil-1', nombre_perfil: 'ADMIN' }] };
      }
      throw new Error(`Consulta inesperada: ${sql}`);
    },
  };
}

function tokenVigente() {
  return crearTokenSesion({ usuarioId: 'usuario-1', empresaId: 'empresa-1' });
}

test('sin token devuelve 401', async () => {
  const middleware = crearMiddlewareSesionFirmada({
    verificarToken: () => null,
  });
  const { res, continuo } = await ejecutarMiddleware(middleware, request());

  assert.equal(res.statusCode, 401);
  assert.equal(continuo, false);
});

test('un token vencido devuelve 401 sin consultar la base', async () => {
  const now = Date.now;
  let consultas = 0;
  let token;
  try {
    Date.now = () => 2_000_000_000_000;
    token = tokenVigente();
    Date.now = () => 2_000_000_061_000;
    const middleware = crearMiddlewareSesionFirmada({
      db: { async query() { consultas += 1; return { rows: [] }; } },
    });
    const { res, continuo } = await ejecutarMiddleware(middleware, request(token));

    assert.equal(res.statusCode, 401);
    assert.equal(continuo, false);
    assert.equal(consultas, 0);
  } finally {
    Date.now = now;
  }
});

test('un usuario desactivado devuelve 401', async () => {
  const middleware = crearMiddlewareSesionFirmada({
    db: crearDb({
      id: 'usuario-1',
      empresa_id: 'empresa-1',
      activo: false,
    }),
  });
  const { res, continuo } = await ejecutarMiddleware(
    middleware,
    request(tokenVigente())
  );

  assert.equal(res.statusCode, 401);
  assert.equal(continuo, false);
});

test('un usuario bloqueado no conserva acceso con el token vigente', async () => {
  const middleware = crearMiddlewareSesionFirmada({
    db: crearDb({
      id: 'usuario-1',
      empresa_id: 'empresa-1',
      activo: true,
      bloqueado_hasta: new Date(Date.now() + 60_000),
    }),
  });
  const { res, continuo } = await ejecutarMiddleware(
    middleware,
    request(tokenVigente())
  );

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.code, 'USUARIO_BLOQUEADO');
  assert.equal(continuo, false);
});

test('la identidad de los headers se reemplaza con la del token', async () => {
  const middleware = crearMiddlewareSesionFirmada({
    db: crearDb({
      id: 'usuario-1',
      empresa_id: 'empresa-1',
      activo: true,
      debe_cambiar_clave: false,
      bloqueado_hasta: null,
    }),
  });
  const req = request(tokenVigente());
  req.headers['x-usuario-id'] = 'usuario-ajeno';
  req.headers['x-empresa-id'] = 'empresa-ajena';

  const { res, continuo } = await ejecutarMiddleware(middleware, req);

  assert.equal(res.statusCode, 200);
  assert.equal(continuo, true);
  assert.equal(req.headers['x-usuario-id'], 'usuario-1');
  assert.equal(req.headers['x-empresa-id'], 'empresa-1');
});
