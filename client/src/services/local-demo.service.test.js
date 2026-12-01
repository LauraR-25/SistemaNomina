import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import {
  autenticarDemoLocal,
  DEMO_LOCAL_CREDENTIALS,
  ejecutarSolicitudDemoLocal,
  solicitarCuentaDemoLocal,
} from './local-demo.service.js';
import { accionesParaPagina } from '../config/permisos.config.js';

const valoresLocalStorage = new Map();
globalThis.localStorage = {
  getItem: (clave) => valoresLocalStorage.get(clave) ?? null,
  setItem: (clave, valor) => valoresLocalStorage.set(clave, String(valor)),
  removeItem: (clave) => valoresLocalStorage.delete(clave),
};

beforeEach(() => valoresLocalStorage.clear());

test('el acceso demo local valida contraseña y RIF sin llamar al servidor', async () => {
  const resultado = await autenticarDemoLocal({
    ...DEMO_LOCAL_CREDENTIALS,
    empresa: DEMO_LOCAL_CREDENTIALS.rif,
  });
  const rifIncorrecto = await autenticarDemoLocal({
    ...DEMO_LOCAL_CREDENTIALS,
    empresa: 'J-00000000-0',
  });

  assert.equal(resultado.ok, true);
  assert.equal(resultado.sesion.modoDemoLocal, true);
  const accionesPersonas = accionesParaPagina('rrhh-personas', (...llave) =>
    resultado.sesion.metodos.some((metodo) =>
      [metodo.subsistema, metodo.clase, metodo.metodo].join('|') === llave.join('|')
    )
  );
  assert.equal(accionesPersonas.crear, true);
  assert.equal(accionesPersonas.editar, true);
  assert.equal(rifIncorrecto.ok, false);
});

test('la solicitud de cuenta requiere aprobación local y los cambios quedan en este navegador', async () => {
  const alta = await solicitarCuentaDemoLocal({
    cedula: 'V-00000003',
    email: 'nueva@example.invalid',
    username: 'nueva',
    password: 'ClaveDemo2026',
  });
  const loginPendiente = await autenticarDemoLocal({
    username: 'nueva',
    password: 'ClaveDemo2026',
    empresa: DEMO_LOCAL_CREDENTIALS.rif,
  });
  const solicitudes = await ejecutarSolicitudDemoLocal('/seguridad/solicitudes-cuenta');
  const aprobacion = await ejecutarSolicitudDemoLocal(
    `/seguridad/solicitudes-cuenta/${solicitudes.data[0].id}/aprobar`,
    { method: 'PATCH', body: JSON.stringify({}) }
  );
  const login = await autenticarDemoLocal({
    username: 'nueva',
    password: 'ClaveDemo2026',
    empresa: DEMO_LOCAL_CREDENTIALS.rif,
  });
  const altaPersona = await ejecutarSolicitudDemoLocal(
    '/rrhh/personas',
    { method: 'POST', body: JSON.stringify({ cedula: 'V-00000004', nombres: 'Demo' }) },
    login.sesion
  );
  const personas = await ejecutarSolicitudDemoLocal('/rrhh/personas', {}, login.sesion);

  assert.equal(alta.ok, true);
  assert.equal(loginPendiente.ok, false);
  assert.equal(aprobacion.ok, true);
  assert.equal(login.ok, true);
  assert.equal(altaPersona.ok, true);
  assert.equal(personas.data.length, 3);
});

test('las rutas no simuladas reportan un error explícito', async () => {
  const resultado = await ejecutarSolicitudDemoLocal('/ruta/no-soportada');

  assert.equal(resultado.ok, false);
  assert.equal(resultado.code, 'DEMO_ROUTE_NOT_SUPPORTED');
});

test('migra datos demo previos sin descartar registros', async () => {
  valoresLocalStorage.set(
    'sistema_nomina_demo_local_v1',
    JSON.stringify({
      version: 1,
      personas: [{ id: 'persona-existente', nombres: 'Nombre', apellidos: 'Anterior' }],
      cuentasBancarias: [],
      conceptos: [],
      usuarios: [],
    })
  );

  const personas = await ejecutarSolicitudDemoLocal('/rrhh/personas');
  const metodos = await ejecutarSolicitudDemoLocal('/seguridad/metodos');

  assert.equal(personas.data[0].primer_nombre, 'Nombre');
  assert.ok(metodos.data.some((metodo) => metodo.metodo === 'postPersona'));
});
