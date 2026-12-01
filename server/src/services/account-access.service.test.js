import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aprobarSolicitudCuenta,
  confirmarCorreoCuenta,
  restablecerConToken,
  solicitarCuenta,
  solicitarRestablecimiento,
} from './account-access.service.js';

function crearPool(queryCliente, queryPool = async () => ({ rows: [] })) {
  const cliente = {
    query: queryCliente,
    release() {},
  };
  return {
    connect: async () => cliente,
    query: queryPool,
  };
}

test('la solicitud de cuenta no revela si la persona ya tiene usuario', async () => {
  const consultas = [];
  const db = crearPool(async (sql) => {
    consultas.push(sql);
    if (sql.includes('SELECT p.id, p.email')) {
      return {
        rows: [{
          id: 'persona-1',
          email: 'ana@example.com',
          empresa_id: 'empresa-1',
        }],
      };
    }
    if (sql.includes('FROM usuario')) return { rows: [{ id: 'usuario-existente' }] };
    return { rows: [] };
  });

  const resultado = await solicitarCuenta(
    {
      username: 'ana',
      email: 'ana@example.com',
      password: 'ClaveSegura1',
    },
    {
      pool: db,
      configuracionCorreo: () => ({ host: 'smtp.example.com' }),
      enviarCorreo: async () => {
        throw new Error('No debe enviar correo a una persona con cuenta.');
      },
    }
  );

  assert.deepEqual(resultado, {
    message:
      'Si los datos corresponden a una persona activa y la solicitud puede procesarse, recibirás un correo para verificar la dirección antes de enviarla a aprobación. Revisa Spam; si ya enviaste la solicitud y no llegó el enlace, vuelve a enviarla para solicitar otro.',
  });
  assert.equal(consultas.some((sql) => sql.includes('INSERT INTO solicitud_cuenta')), false);
  assert.equal(consultas.includes('COMMIT'), true);
});

test('el registro por correo rechaza coincidencias de personas ambiguas', async () => {
  const consultas = [];
  let correoEnviado = false;
  const db = crearPool(async (sql, parametros = []) => {
    consultas.push({ sql, parametros });
    if (sql.includes('SELECT p.id, p.email')) {
      return {
        rows: [
          { id: 'persona-1', email: 'ana@example.com', empresa_id: 'empresa-1' },
          { id: 'persona-2', email: 'ana@example.com', empresa_id: 'empresa-2' },
        ],
      };
    }
    return { rows: [] };
  });

  const resultado = await solicitarCuenta(
    {
      cedula: 'V-123',
      username: 'ana',
      email: 'ana@example.com',
      password: 'ClaveSegura1',
    },
    {
      pool: db,
      configuracionCorreo: () => ({ host: 'smtp.example.com' }),
      enviarCorreo: async () => {
        correoEnviado = true;
      },
    }
  );
  const busquedaPersona = consultas.find(({ sql }) =>
    sql.includes('SELECT p.id, p.email')
  );

  assert.match(resultado.message, /persona activa/i);
  assert.equal(busquedaPersona.parametros.length, 2);
  assert.match(busquedaPersona.sql, /lower\(p\.email\) = lower\(\$1\)/);
  assert.match(busquedaPersona.sql, /upper\(p\.cedula\) = upper\(\$2\)/);
  assert.equal(
    consultas.some(({ sql }) => sql.includes('INSERT INTO solicitud_cuenta')),
    false
  );
  assert.equal(correoEnviado, false);
});

test('la solicitud se guarda por verificar y envía el enlace al correo de la ficha', async () => {
  const consultas = [];
  let correoEnviado;
  let confirmadaTransaccion = false;
  const db = crearPool(async (sql) => {
    consultas.push(sql);
    if (sql.includes('SELECT p.id, p.email')) {
      return {
        rows: [{
          id: 'persona-1',
          email: 'ana@example.com',
          empresa_id: 'empresa-1',
        }],
      };
    }
    if (sql.includes('INSERT INTO solicitud_cuenta')) {
      return { rows: [{ id: 'solicitud-1' }] };
    }
    if (sql === 'COMMIT') confirmadaTransaccion = true;
    return { rows: [] };
  });

  const resultado = await solicitarCuenta(
    {
      cedula: 'V-123',
      username: 'ana',
      email: 'ana@example.com',
      password: 'ClaveSegura1',
      ip: '127.0.0.1',
    },
    {
      pool: db,
      env: { ACCOUNT_EMAIL_VERIFICATION_TTL_MINUTES: '30' },
      configuracionCorreo: () => ({ host: 'smtp.example.com' }),
      enviarCorreo: async (datos) => {
        assert.equal(confirmadaTransaccion, true);
        correoEnviado = datos;
      },
    }
  );

  assert.match(resultado.message, /verificar la dirección/i);
  assert.equal(correoEnviado.to, 'ana@example.com');
  assert.equal(correoEnviado.minutos, 30);
  assert.equal(consultas.some((sql) => sql.includes("'POR_VERIFICAR'")), true);
  const insercionToken = consultas.find((sql) =>
    sql.includes('INSERT INTO token_verificacion_cuenta')
  );
  assert.ok(insercionToken);
});

test('reenviar una solicitud aún no verificada genera un enlace nuevo', async () => {
  const consultas = [];
  let correoEnviado;
  const db = crearPool(async (sql) => {
    consultas.push(sql);
    if (sql.includes('SELECT p.id, p.email')) {
      return {
        rows: [{
          id: 'persona-1',
          email: 'ana@example.com',
          empresa_id: 'empresa-1',
        }],
      };
    }
    if (sql.includes('FROM usuario')) return { rows: [] };
    if (sql.includes('FROM solicitud_cuenta') && sql.includes('FOR UPDATE')) {
      return {
        rows: [{
          id: 'solicitud-1',
          persona_id: 'persona-1',
          estado: 'POR_VERIFICAR',
        }],
      };
    }
    return { rows: [] };
  });

  const resultado = await solicitarCuenta(
    {
      cedula: 'V-123',
      username: 'ana',
      email: 'ana@example.com',
      password: 'ClaveSegura1',
    },
    {
      pool: db,
      configuracionCorreo: () => ({ host: 'smtp.example.com' }),
      enviarCorreo: async (datos) => {
        correoEnviado = datos;
      },
    }
  );

  assert.match(resultado.message, /vuelve a enviarla/i);
  assert.equal(correoEnviado.to, 'ana@example.com');
  assert.equal(
    consultas.some((sql) => sql.includes('UPDATE token_verificacion_cuenta')),
    true
  );
  assert.equal(
    consultas.some((sql) => sql.includes('INSERT INTO token_verificacion_cuenta')),
    true
  );
  assert.equal(
    consultas.some((sql) => sql.includes('INSERT INTO solicitud_cuenta')),
    false
  );
});

test('si falla el correo, la solicitud queda expirada y no bloquea un nuevo intento', async () => {
  const consultas = [];
  const db = crearPool(async (sql) => {
    consultas.push(sql);
    if (sql.includes('SELECT p.id, p.email')) {
      return {
        rows: [{
          id: 'persona-1',
          email: 'ana@example.com',
          empresa_id: 'empresa-1',
        }],
      };
    }
    if (sql.includes('INSERT INTO solicitud_cuenta')) {
      return { rows: [{ id: 'solicitud-1' }] };
    }
    return { rows: [] };
  });

  await assert.rejects(
    solicitarCuenta(
      {
        cedula: 'V-123',
        username: 'ana',
        email: 'ana@example.com',
        password: 'ClaveSegura1',
      },
      {
        pool: db,
        configuracionCorreo: () => ({ host: 'smtp.example.com' }),
        enviarCorreo: async () => {
          throw new Error('SMTP no disponible');
        },
      }
    ),
    (error) => error.status === 503
  );

  assert.equal(consultas.some((sql) => sql.includes("SET estado = 'EXPIRADA'")), true);
  assert.equal(consultas.some((sql) => sql.includes('DELETE FROM token_verificacion_cuenta')), true);
});

test('la verificación consume el token y solo entonces pasa la solicitud a pendiente', async () => {
  const consultas = [];
  const db = crearPool(async (sql, parametros = []) => {
    consultas.push({ sql, parametros });
    if (sql.includes('FROM token_verificacion_cuenta tv')) {
      return {
        rows: [{
          token_id: 'token-1',
          token_expira_en: new Date(Date.now() + 60_000),
          usado_en: null,
          solicitud_id: 'solicitud-1',
          estado: 'POR_VERIFICAR',
          solicitud_expira_en: new Date(Date.now() + 60_000),
        }],
      };
    }
    return { rows: [] };
  });

  const resultado = await confirmarCorreoCuenta(
    { token: 'token-de-verificacion-de-prueba' },
    { pool: db }
  );

  assert.match(resultado.message, /pendiente de aprobación/i);
  assert.equal(
    consultas.some(({ sql }) => sql.includes('SET usado_en = now()')),
    true
  );
  assert.equal(
    consultas.some(({ sql }) => sql.includes("SET estado = 'PENDIENTE'")),
    true
  );
});

test('un enlace de verificación vencido no cambia el estado de la solicitud', async () => {
  const consultas = [];
  const db = crearPool(async (sql) => {
    consultas.push(sql);
    if (sql.includes('FROM token_verificacion_cuenta tv')) {
      return {
        rows: [{
          token_id: 'token-1',
          token_expira_en: new Date(Date.now() - 60_000),
          usado_en: null,
          solicitud_id: 'solicitud-1',
          estado: 'POR_VERIFICAR',
          solicitud_expira_en: new Date(Date.now() + 60_000),
        }],
      };
    }
    return { rows: [] };
  });

  await assert.rejects(
    confirmarCorreoCuenta(
      { token: 'token-de-verificacion-de-prueba' },
      { pool: db }
    ),
    (error) => error.status === 400
  );
  assert.equal(consultas.some((sql) => sql.includes("SET estado = 'PENDIENTE'")), false);
});

test('el restablecimiento de clave invalida el token y revoca refresh tokens', async () => {
  const consultas = [];
  const db = crearPool(async (sql) => {
    consultas.push(sql);
    if (sql.includes('SELECT tr.id')) {
      return {
        rows: [{
          id: 'token-1',
          usuario_id: 'usuario-1',
          expira_en: new Date(Date.now() + 60_000),
          usado_en: null,
          activo: true,
        }],
      };
    }
    return { rows: [] };
  });

  const resultado = await restablecerConToken(
    { token: 'token-secreto-de-prueba', nueva: 'ClaveSegura1' },
    { pool: db }
  );

  assert.match(resultado.message, /Contraseña restablecida/);
  assert.equal(consultas.some((sql) => sql.includes('UPDATE usuario')), true);
  assert.equal(consultas.some((sql) => sql.includes('UPDATE token_restauracion_clave')), true);
  assert.equal(consultas.some((sql) => sql.includes('UPDATE refresh_token')), true);
});

test('aprobar una solicitud crea solo un usuario ligado a la persona y perfil USUARIO', async () => {
  const consultas = [];
  const db = crearPool(async (sql, parametros = []) => {
    consultas.push({ sql, parametros });
    if (sql.includes('FROM solicitud_cuenta') && sql.includes('FOR UPDATE')) {
      return {
        rows: [{
          id: 'solicitud-1',
          empresa_id: 'empresa-1',
          persona_id: 'persona-1',
          username: 'ana',
          password_hash: 'bcrypt-hash',
          estado: 'PENDIENTE',
          expira_en: new Date(Date.now() + 60_000),
        }],
      };
    }
    if (sql.includes('FROM empresa')) return { rows: [{ id: 'empresa-1' }] };
    if (sql.includes('FROM persona')) return { rows: [{ id: 'persona-1' }] };
    if (sql.includes('FROM usuario')) return { rows: [] };
    if (sql.includes('FROM perfil')) return { rows: [{ id: 4 }] };
    if (sql.includes('INSERT INTO usuario (')) {
      return { rows: [{ id: 'usuario-nuevo', username: 'ana' }] };
    }
    return { rows: [] };
  });

  const usuario = await aprobarSolicitudCuenta(
    'solicitud-1',
    'empresa-1',
    'revisor-1',
    db
  );
  const insercionUsuario = consultas.find(({ sql }) => sql.includes('INSERT INTO usuario ('));

  assert.deepEqual(usuario, { id: 'usuario-nuevo', username: 'ana' });
  assert.deepEqual(insercionUsuario.parametros, [
    'empresa-1',
    'persona-1',
    'ana',
    'bcrypt-hash',
  ]);
  assert.equal(consultas.some(({ sql }) => sql.includes('INSERT INTO usuario_perfil')), true);
  assert.equal(consultas.some(({ sql }) => sql.includes("estado = 'APROBADA'")), true);
});

test('una solicitud vencida no puede aprobarse y se marca expirada', async () => {
  const consultas = [];
  const db = crearPool(async (sql) => {
    consultas.push(sql);
    if (sql.includes('FROM solicitud_cuenta') && sql.includes('FOR UPDATE')) {
      return {
        rows: [{
          id: 'solicitud-1',
          empresa_id: 'empresa-1',
          persona_id: 'persona-1',
          username: 'ana',
          password_hash: 'bcrypt-hash',
          estado: 'PENDIENTE',
          expira_en: new Date(Date.now() - 60_000),
        }],
      };
    }
    return { rows: [] };
  });

  await assert.rejects(
    aprobarSolicitudCuenta('solicitud-1', 'empresa-1', 'revisor-1', db),
    (error) => error.status === 409
  );
  assert.equal(consultas.some((sql) => sql.includes("estado = 'EXPIRADA'")), true);
  assert.equal(consultas.some((sql) => sql.includes('INSERT INTO usuario (')), false);
  assert.equal(consultas.includes('COMMIT'), true);
});

test('una solicitud de recuperación desconocida devuelve el mismo mensaje genérico', async () => {
  const db = crearPool(async (sql) => {
    if (sql.includes('SELECT u.id, p.email')) return { rows: [] };
    return { rows: [] };
  });

  const resultado = await solicitarRestablecimiento(
    { username: 'no-existe', email: 'x@example.com' },
    {
      pool: db,
      env: {},
      configuracionCorreo: () => ({ host: 'smtp.example.com' }),
      enviarCorreo: async () => {
        throw new Error('No debe enviar correo a una cuenta inexistente.');
      },
    }
  );

  assert.deepEqual(resultado, {
    message:
      'Si los datos coinciden con una cuenta activa, recibirás un enlace para restablecer la contraseña.',
  });
});
