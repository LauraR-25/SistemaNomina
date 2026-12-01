import assert from 'node:assert/strict';
import test from 'node:test';

process.env.DATABASE_URL ??= 'postgres://test:test@localhost:5432/test';

const { autenticarUsuario } = await import('./auth-rbac.service.js');

const usuario = {
  usuario_id: 'usuario-1',
  empresa_id: 'empresa-1',
  persona_id: 'persona-1',
  username: 'ana',
  password_hash: 'hash',
  activo: true,
  debe_cambiar_clave: false,
  intentos_fallidos: 2,
  bloqueado_hasta: null,
  razon_social: 'Empresa',
  nombre_comercial: 'Empresa',
  rif: 'J-40123456-7',
  moneda_codigo: 'VES',
  primer_nombre: 'Ana',
  primer_apellido: 'Pérez',
};

function crearDependencias({ actualizarPassword = false } = {}) {
  const consultas = [];
  const client = {
    async query(sql, params = []) {
      consultas.push({ sql, params });
      if (sql.includes('FROM usuario u')) {
        return { rows: [{ ...usuario }] };
      }
      if (sql.includes('UPDATE usuario')) {
        return { rows: [] };
      }
      throw new Error(`Consulta inesperada: ${sql}`);
    },
    release() {},
  };

  return {
    consultas,
    dependencias: {
      pool: { async connect() { return client; } },
      compararClave: async () => actualizarPassword,
      cargarPerfilesOpciones: async () => ({
        perfiles: [],
        opciones: [],
      }),
      emitirRefreshToken: async () => ({ token: 'refresh-token' }),
      armarSesion: () => ({ token: 'access-token' }),
    },
  };
}

test('el login fallido persiste el nuevo contador de intentos', async () => {
  const { consultas, dependencias } = crearDependencias();

  const resultado = await autenticarUsuario(
    {
      username: 'ana',
      password: 'incorrecta',
      empresaRif: 'J-40123456-7',
    },
    dependencias
  );

  const actualizacion = consultas.find(({ sql }) => sql.includes('UPDATE usuario'));
  assert.equal(resultado.ok, false);
  assert.match(consultas[0].sql, /AND e\.rif = \$2/);
  assert.deepEqual(consultas[0].params, ['ana', 'J-40123456-7']);
  assert.match(actualizacion.sql, /intentos_fallidos = \$1/);
  assert.deepEqual(actualizacion.params, [3, null, usuario.usuario_id]);
});

test('el login exitoso reinicia intentos y registra ultimo_acceso', async () => {
  const { consultas, dependencias } = crearDependencias({
    actualizarPassword: true,
  });

  const resultado = await autenticarUsuario(
    {
      username: 'ana',
      password: 'correcta',
      empresaRif: 'J-40123456-7',
    },
    dependencias
  );

  const actualizacion = consultas.find(({ sql }) => sql.includes('UPDATE usuario'));
  assert.equal(resultado.ok, true);
  assert.match(actualizacion.sql, /intentos_fallidos = 0/);
  assert.match(actualizacion.sql, /bloqueado_hasta = NULL/);
  assert.match(actualizacion.sql, /ultimo_acceso = now\(\)/);
  assert.deepEqual(actualizacion.params, [usuario.usuario_id]);
});

test('el login carga los perfiles usando la empresa del usuario', async () => {
  const { dependencias } = crearDependencias({ actualizarPassword: true });
  const perfiles = [{ id: 1, nombre_perfil: 'ADMIN' }];
  const opciones = [{ nombre: 'RRHH' }];
  let argumentosAutorizacion;
  dependencias.cargarPerfilesOpciones = async (...argumentos) => {
    argumentosAutorizacion = argumentos;
    return { perfiles, opciones, metodos: [] };
  };
  dependencias.armarSesion = (_user, perfilesSesion, opcionesSesion, metodos) => ({
    perfiles: perfilesSesion,
    opciones: opcionesSesion,
    metodos,
  });

  const resultado = await autenticarUsuario(
    {
      username: 'ana',
      password: 'correcta',
      empresaRif: 'J-40123456-7',
    },
    dependencias
  );

  assert.equal(argumentosAutorizacion[1], usuario.usuario_id);
  assert.equal(argumentosAutorizacion[2], usuario.empresa_id);
  assert.deepEqual(resultado.sesion.perfiles, perfiles);
  assert.deepEqual(resultado.sesion.opciones, opciones);
});

test('el login encuentra usuarios sin distinguir mayúsculas', async () => {
  const { consultas, dependencias } = crearDependencias({
    actualizarPassword: true,
  });

  const resultado = await autenticarUsuario(
    {
      username: 'Ana',
      password: 'correcta',
      empresaRif: 'J-40123456-7',
    },
    dependencias
  );

  assert.equal(resultado.ok, true);
  assert.match(consultas[0].sql, /lower\(u\.username\) = lower\(\$1\)/);
  assert.deepEqual(consultas[0].params, ['Ana', 'J-40123456-7']);
});

test('el servicio rechaza login sin empresa antes de consultar usuarios', async () => {
  let conecto = false;
  const resultado = await autenticarUsuario(
    { username: 'ana', password: 'correcta' },
    { pool: { async connect() { conecto = true; } } }
  );

  assert.equal(resultado.ok, false);
  assert.equal(resultado.code, 'EMPRESA_REQUERIDA');
  assert.equal(conecto, false);
});
