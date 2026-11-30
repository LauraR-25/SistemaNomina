import { pool, withTransaction } from '../config/db.js';

const SELECT_PRESTAMO = `
  SELECT pr.*,
         c.persona_id,
         p.primer_nombre,
         p.primer_apellido,
         p.cedula,
         co.nombre AS concepto_nombre,
         e.moneda_codigo,
         json_build_object(
           'id', p.id,
           'cedula', p.cedula,
           'primer_nombre', p.primer_nombre,
           'primer_apellido', p.primer_apellido
         ) AS persona,
         json_build_object('id', co.id, 'codigo', co.codigo, 'nombre', co.nombre) AS concepto
  FROM prestamo pr
  INNER JOIN contrato c ON c.id = pr.contrato_id
  INNER JOIN persona p ON p.id = c.persona_id
  INNER JOIN concepto co ON co.id = pr.concepto_id
  INNER JOIN empresa e ON e.id = pr.empresa_id
`;

const SELECT_CUOTA = `
  SELECT cp.*,
         pn.estado AS periodo_estado,
         pn.fecha_inicio AS periodo_fecha_inicio,
         pn.fecha_fin AS periodo_fecha_fin,
         json_build_object(
           'id', pn.id,
           'estado', pn.estado,
           'fecha_inicio', pn.fecha_inicio,
           'fecha_fin', pn.fecha_fin
         ) AS periodo
  FROM cuota_prestamo cp
  INNER JOIN prestamo pr ON pr.id = cp.prestamo_id
  INNER JOIN contrato c ON c.id = pr.contrato_id
  LEFT JOIN periodo_nomina pn ON pn.id = cp.periodo_id
`;

function fallar(status, mensaje) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

function sumarMeses(fechaISO, meses) {
  const [anio, mes, dia] = fechaISO.split('-').map(Number);
  const destino = new Date(Date.UTC(anio, mes - 1 + meses, 1));
  const anioDestino = destino.getUTCFullYear();
  const mesDestino = destino.getUTCMonth();
  const ultimoDia = new Date(Date.UTC(anioDestino, mesDestino + 1, 0)).getUTCDate();
  const diaFinal = Math.min(dia, ultimoDia);
  return new Date(Date.UTC(anioDestino, mesDestino, diaFinal)).toISOString().slice(0, 10);
}

async function validarContrato(client, empresaId, contratoId) {
  const res = await client.query(
    'SELECT id FROM contrato WHERE id = $1 AND empresa_id = $2',
    [contratoId, empresaId]
  );
  if (res.rowCount === 0) {
    throw fallar(400, 'El contrato indicado no pertenece a la empresa de la sesión.');
  }
}

async function validarConcepto(client, empresaId, conceptoId) {
  const res = await client.query(
    'SELECT id FROM concepto WHERE id = $1 AND empresa_id = $2',
    [conceptoId, empresaId]
  );
  if (res.rowCount === 0) {
    throw fallar(400, 'El concepto indicado no pertenece a la empresa de la sesión.');
  }
}

async function obtenerPrestamoBase(client, id, empresaId) {
  const res = await client.query(
    'SELECT * FROM prestamo WHERE id = $1 AND empresa_id = $2',
    [id, empresaId]
  );
  if (res.rowCount === 0) throw fallar(404, 'El préstamo no fue encontrado.');
  return res.rows[0];
}

async function obtenerCuotaBase(client, id, empresaId) {
  const res = await client.query(
    `${SELECT_CUOTA} WHERE cp.id = $1 AND pr.empresa_id = $2`,
    [id, empresaId]
  );
  if (res.rowCount === 0) throw fallar(404, 'La cuota no fue encontrada.');
  return res.rows[0];
}

export async function listarPrestamos(empresaId, filtros = {}) {
  const condiciones = ['pr.empresa_id = $1'];
  const valores = [empresaId];

  if (filtros.estado) {
    valores.push(filtros.estado);
    condiciones.push(`pr.estado = $${valores.length}`);
  }
  if (filtros.personaId) {
    valores.push(filtros.personaId);
    condiciones.push(`c.persona_id = $${valores.length}`);
  }

  const res = await pool.query(
    `${SELECT_PRESTAMO} WHERE ${condiciones.join(' AND ')} ORDER BY pr.created_at DESC, pr.fecha_aprobacion DESC`,
    valores
  );
  return res.rows;
}

export async function obtenerPrestamo(id, empresaId, personaId = null) {
  const valores = [id, empresaId];
  let condicionPersona = '';
  if (personaId) {
    valores.push(personaId);
    condicionPersona = ` AND c.persona_id = $${valores.length}`;
  }
  const res = await pool.query(
    `${SELECT_PRESTAMO} WHERE pr.id = $1 AND pr.empresa_id = $2${condicionPersona}`,
    valores
  );
  return res.rows[0] ?? null;
}

export async function crearPrestamo(datos, empresaId) {
  const prestamoId = await withTransaction(async (client) => {
    await validarContrato(client, empresaId, datos.contratoId);
    await validarConcepto(client, empresaId, datos.conceptoId);

    const valorCuota = Math.round((datos.montoAprobado / datos.nroCuotas) * 100) / 100;

    const res = await client.query(
      `INSERT INTO prestamo (
         empresa_id, contrato_id, concepto_id, monto_aprobado, saldo_pendiente,
         nro_cuotas, modalidad_descuento, valor_cuota,
         fecha_aprobacion, fecha_inicio_descuento, estado, observacion
       )
       VALUES ($1, $2, $3, $4, $4, $5, 'CUOTA_FIJA', $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        empresaId,
        datos.contratoId,
        datos.conceptoId,
        datos.montoAprobado,
        datos.nroCuotas,
        valorCuota,
        datos.fechaAprobacion,
        datos.fechaInicioDescuento,
        datos.estado,
        datos.observacion ?? null,
      ]
    );

    const prestamoId = res.rows[0].id;
    for (let numero = 1; numero <= datos.nroCuotas; numero += 1) {
      const montoCuota =
        numero === datos.nroCuotas
          ? Math.round((datos.montoAprobado - valorCuota * (datos.nroCuotas - 1)) * 100) / 100
          : valorCuota;

      await client.query(
        `INSERT INTO cuota_prestamo (
           prestamo_id, nro_cuota, periodo_id, fecha_vencimiento,
           monto_cuota, monto_descontado, estado
         )
         VALUES ($1, $2, NULL, $3, $4, 0, 'PENDIENTE')`,
        [prestamoId, numero, sumarMeses(datos.fechaInicioDescuento, numero - 1), montoCuota]
      );
    }

    return prestamoId;
  });
  return obtenerPrestamo(prestamoId, empresaId);
}

export async function anularPrestamo(id, empresaId) {
  await withTransaction(async (client) => {
    await obtenerPrestamoBase(client, id, empresaId);
    await client.query(
      "UPDATE prestamo SET estado = 'ANULADO' WHERE id = $1 AND empresa_id = $2",
      [id, empresaId]
    );
  });
  return obtenerPrestamo(id, empresaId);
}

export async function aprobarPrestamo(id, empresaId) {
  await withTransaction(async (client) => {
    const prestamo = await obtenerPrestamoBase(client, id, empresaId);
    if (prestamo.estado !== 'SOLICITADO') {
      throw fallar(409, 'Solo se pueden aprobar préstamos solicitados.');
    }
    await client.query(
      `UPDATE prestamo
       SET estado = 'ACTIVO'
       WHERE id = $1 AND empresa_id = $2`,
      [id, empresaId]
    );
  });
  return obtenerPrestamo(id, empresaId);
}

export async function listarCuotas(prestamoId, empresaId, filtros = {}) {
  const condiciones = ['pr.id = $1', 'pr.empresa_id = $2'];
  const valores = [prestamoId, empresaId];

  if (filtros.estado) {
    valores.push(filtros.estado);
    condiciones.push(`cp.estado = $${valores.length}`);
  }
  if (filtros.personaId) {
    valores.push(filtros.personaId);
    condiciones.push(`c.persona_id = $${valores.length}`);
  }

  const res = await pool.query(
    `${SELECT_CUOTA} WHERE ${condiciones.join(' AND ')} ORDER BY cp.nro_cuota`,
    valores
  );
  return res.rows;
}

export async function obtenerCuota(id, empresaId, personaId = null) {
  const valores = [id, empresaId];
  let condicionPersona = '';
  if (personaId) {
    valores.push(personaId);
    condicionPersona = ` AND c.persona_id = $${valores.length}`;
  }
  const res = await pool.query(
    `${SELECT_CUOTA} WHERE cp.id = $1 AND pr.empresa_id = $2${condicionPersona}`,
    valores
  );
  return res.rows[0] ?? null;
}

export async function actualizarCuota(id, datos, empresaId) {
  await withTransaction(async (client) => {
    const actual = await obtenerCuotaBase(client, id, empresaId);
    if (actual.estado !== 'PENDIENTE') {
      throw fallar(400, 'Solo se pueden editar cuotas pendientes.');
    }

    const campos = [];
    const valores = [];
    function agregar(columna, valor) {
      valores.push(valor);
      campos.push(`${columna} = $${valores.length}`);
    }

    if (datos.fechaVencimiento !== undefined) {
      agregar('fecha_vencimiento', datos.fechaVencimiento);
    }
    if (datos.montoCuota !== undefined) agregar('monto_cuota', datos.montoCuota);
    if (datos.estado === 'CONDONADA') {
      agregar('estado', 'CONDONADA');
      agregar('monto_descontado', 0);
    }

    if (campos.length === 0) throw fallar(400, 'No se indicaron campos para actualizar.');

    valores.push(id, empresaId);
    await client.query(
      `UPDATE cuota_prestamo
       SET ${campos.join(', ')}
       WHERE id = $${valores.length - 1}
         AND prestamo_id IN (SELECT id FROM prestamo WHERE empresa_id = $${valores.length})`,
      valores
    );

  });
  return obtenerCuota(id, empresaId);
}
