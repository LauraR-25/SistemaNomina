import assert from 'node:assert/strict';
import test from 'node:test';

process.env.DATABASE_URL ??= 'postgres://test:test@localhost:5432/test';

const [
  { pool },
  { obtenerContratoPropio },
  { listarCuentasBancarias, obtenerCuentaBancaria },
  { listarAfiliaciones, obtenerAfiliacion },
  { listarRecibos, obtenerRecibo },
  { listarCuotas, listarPrestamos, obtenerPrestamo },
] = await Promise.all([
  import('../config/db.js'),
  import('./contratos.service.js'),
  import('./catalogos-tenant.service.js'),
  import('./aportes-ley.service.js'),
  import('./nomina-recibos.service.js'),
  import('./prestamos.service.js'),
]);

const EMPRESA_ID = 'empresa-token';
const PERSONA_ID = 'persona-token';

async function verificarConsultaPropia(callback, consultaEsperada) {
  const original = pool.query;
  const consultas = [];
  pool.query = async (sql, parametros = []) => {
    consultas.push({ sql, parametros });
    return { rows: [] };
  };

  try {
    await callback();
    const consulta = consultas[consultaEsperada];
    assert.ok(consulta, 'El endpoint debe consultar el recurso propio.');
    assert.match(consulta.sql, /persona_id|c\.persona_id/);
    assert.ok(consulta.parametros.includes(PERSONA_ID));
    assert.ok(consulta.parametros.includes(EMPRESA_ID));
  } finally {
    pool.query = original;
  }
}

test('el contrato propio se resuelve con la persona del usuario', async () => {
  await verificarConsultaPropia(
    () => obtenerContratoPropio(PERSONA_ID, EMPRESA_ID),
    0
  );
});

test('recibos propios filtran listas y detalles por persona', async () => {
  await verificarConsultaPropia(
    () => listarRecibos(EMPRESA_ID, { personaId: PERSONA_ID }),
    0
  );
  await verificarConsultaPropia(
    () =>
      assert.rejects(
        obtenerRecibo('recibo-ajeno', EMPRESA_ID, PERSONA_ID),
        (error) => error.status === 404
      ),
    0
  );
});

test('prestamos y cuotas propios filtran por persona y empresa', async () => {
  await verificarConsultaPropia(
    () => listarPrestamos(EMPRESA_ID, { personaId: PERSONA_ID }),
    0
  );
  await verificarConsultaPropia(
    () => obtenerPrestamo('prestamo-ajeno', EMPRESA_ID, PERSONA_ID),
    0
  );
  await verificarConsultaPropia(
    () => listarCuotas('prestamo-ajeno', EMPRESA_ID, {
      personaId: PERSONA_ID,
    }),
    0
  );
});

test('cuentas bancarias y afiliaciones propias filtran por persona', async () => {
  await verificarConsultaPropia(
    () => listarCuentasBancarias(EMPRESA_ID, PERSONA_ID),
    0
  );
  await verificarConsultaPropia(
    () => obtenerCuentaBancaria('cuenta-ajena', EMPRESA_ID, PERSONA_ID),
    0
  );
  await verificarConsultaPropia(
    () => listarAfiliaciones(EMPRESA_ID, { personaId: PERSONA_ID }),
    0
  );
  await verificarConsultaPropia(
    () => obtenerAfiliacion('afiliacion-ajena', EMPRESA_ID, PERSONA_ID),
    0
  );
});
