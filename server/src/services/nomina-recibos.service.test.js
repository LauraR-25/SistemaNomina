import assert from 'node:assert/strict';
import test from 'node:test';

process.env.DATABASE_URL ??= 'postgres://test:test@localhost:5432/test';

const { pool } = await import('../config/db.js');
const { pagarRecibo } = await import('./nomina-recibos.service.js');

test('pagar recibo bloquea la transición y devuelve el estado dentro de la transacción', async (context) => {
  const consultas = [];
  let recibo = {
    id: 'recibo-1',
    estado: 'PENDIENTE',
    periodo_estado: 'PROCESADO',
    empleado_persona_id: 'persona-1',
  };
  const client = {
    async query(sql, params = []) {
      const consulta = sql.replace(/\s+/g, ' ').trim();
      consultas.push({ sql: consulta, params });

      if (consulta === 'BEGIN' || consulta === 'COMMIT' || consulta === 'ROLLBACK') {
        return { rows: [], rowCount: 0 };
      }

      if (consulta.startsWith('SELECT rp.*, pn.estado AS periodo_estado')) {
        return { rows: [{ ...recibo }], rowCount: 1 };
      }

      if (consulta.startsWith('UPDATE recibo_pago')) {
        recibo = { ...recibo, estado: 'PAGADO' };
        return { rows: [{ id: recibo.id }], rowCount: 1 };
      }

      if (consulta.startsWith('SELECT COUNT(*) AS pendientes')) {
        return { rows: [{ pendientes: 0 }], rowCount: 1 };
      }

      if (consulta.startsWith('UPDATE periodo_nomina')) {
        return { rows: [], rowCount: 1 };
      }

      if (consulta.startsWith('SELECT rp.*, c.persona_id, c.cargo_id')) {
        return {
          rows: [{
            ...recibo,
            persona_id: 'persona-1',
            periodo_id: 'periodo-1',
            contrato_id: 'contrato-1',
          }],
          rowCount: 1,
        };
      }

      if (consulta.startsWith('SELECT dr.*, co.codigo')) {
        return { rows: [], rowCount: 0 };
      }

      throw new Error(`Consulta inesperada: ${consulta}`);
    },
    release() {},
  };

  context.mock.method(pool, 'connect', async () => client);
  context.mock.method(pool, 'query', async () => {
    throw new Error('La lectura del recibo debe usar la transacción actual.');
  });

  const resultado = await pagarRecibo({
    reciboId: 'recibo-1',
    empresaId: 'empresa-1',
    usuarioId: 'usuario-1',
    datos: {
      metodoPago: 'TRANSFERENCIA',
      referenciaPago: 'ref-1',
      cuentaBancariaId: null,
    },
  });

  assert.equal(resultado.estado, 'PAGADO');
  assert.match(
    consultas.find(({ sql }) => sql.startsWith('SELECT rp.*, pn.estado')).sql,
    /FOR UPDATE OF rp, pn$/
  );
  assert.match(
    consultas.find(({ sql }) => sql.startsWith('UPDATE recibo_pago')).sql,
    /AND estado = 'PENDIENTE' RETURNING id$/
  );
});
