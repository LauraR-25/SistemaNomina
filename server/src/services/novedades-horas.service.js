import { pool, withTransaction } from '../config/db.js';

const SELECT_NOVEDAD = `
  SELECT n.*,
         c.persona_id,
         p.primer_nombre,
         p.primer_apellido,
         p.cedula,
         json_build_object('id', co.id, 'codigo', co.codigo, 'nombre', co.nombre) AS concepto,
         json_build_object('id', pn.id, 'estado', pn.estado, 'fecha_inicio', pn.fecha_inicio, 'fecha_fin', pn.fecha_fin) AS periodo,
         e.moneda_codigo
  FROM novedad n
  INNER JOIN contrato c ON c.id = n.contrato_id
  INNER JOIN persona p ON p.id = c.persona_id
  INNER JOIN concepto co ON co.id = n.concepto_id
  LEFT JOIN periodo_nomina pn ON pn.id = n.periodo_id
  INNER JOIN empresa e ON e.id = n.empresa_id
`;

const SELECT_HORA = `
  SELECT rh.*,
         c.persona_id,
         p.primer_nombre,
         p.primer_apellido,
         p.cedula,
         json_build_object('id', pn.id, 'estado', pn.estado, 'fecha_inicio', pn.fecha_inicio, 'fecha_fin', pn.fecha_fin) AS periodo,
         e.moneda_codigo
  FROM registro_horas rh
  INNER JOIN contrato c ON c.id = rh.contrato_id
  INNER JOIN persona p ON p.id = c.persona_id
  LEFT JOIN periodo_nomina pn ON pn.id = rh.periodo_id
  INNER JOIN empresa e ON e.id = rh.empresa_id
`;

function fallar(status, mensaje) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

async function obtenerNovedadBase(client, id, empresaId) {
  const res = await client.query(
    'SELECT * FROM novedad WHERE id = $1 AND empresa_id = $2',
    [id, empresaId]
  );
  if (res.rowCount === 0) throw fallar(404, 'La novedad no fue encontrada.');
  return res.rows[0];
}

async function obtenerRegistroHorasBase(client, id, empresaId) {
  const res = await client.query(
    'SELECT * FROM registro_horas WHERE id = $1 AND empresa_id = $2',
    [id, empresaId]
  );
  if (res.rowCount === 0) {
    throw fallar(404, 'El registro de horas no fue encontrado.');
  }
  return res.rows[0];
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

async function validarPeriodoBorrador(client, empresaId, periodoId) {
  const res = await client.query(
    'SELECT estado FROM periodo_nomina WHERE id = $1 AND empresa_id = $2',
    [periodoId, empresaId]
  );
  if (res.rowCount === 0) {
    throw fallar(400, 'El período indicado no pertenece a la empresa de la sesión.');
  }
  if (res.rows[0].estado !== 'BORRADOR') {
    throw fallar(400, 'Solo se pueden registrar o editar movimientos de un período en BORRADOR.');
  }
}

export async function listarNovedades(empresaId, filtros = {}) {
  const condiciones = ['n.empresa_id = $1'];
  const valores = [empresaId];

  if (filtros.estado) {
    valores.push(filtros.estado);
    condiciones.push(`n.estado = $${valores.length}`);
  }
  if (filtros.contratoId) {
    valores.push(filtros.contratoId);
    condiciones.push(`n.contrato_id = $${valores.length}`);
  }
  if (filtros.periodoId) {
    valores.push(filtros.periodoId);
    condiciones.push(`n.periodo_id = $${valores.length}`);
  }

  const res = await pool.query(
    `${SELECT_NOVEDAD} WHERE ${condiciones.join(' AND ')} ORDER BY n.created_at DESC, n.fecha_novedad DESC`,
    valores
  );
  return res.rows;
}

export async function obtenerNovedad(id, empresaId) {
  const res = await pool.query(
    `${SELECT_NOVEDAD} WHERE n.id = $1 AND n.empresa_id = $2`,
    [id, empresaId]
  );
  return res.rows[0] ?? null;
}

export async function crearNovedad(datos, { empresaId, usuarioId }) {
  const id = await withTransaction(async (client) => {
    await validarContrato(client, empresaId, datos.contratoId);
    await validarConcepto(client, empresaId, datos.conceptoId);
    await validarPeriodoBorrador(client, empresaId, datos.periodoId);

    const res = await client.query(
      `INSERT INTO novedad (
         empresa_id, contrato_id, concepto_id, periodo_id,
         cantidad, monto_unitario, monto_total,
         fecha_novedad, observacion, estado, registrado_por
       )
       VALUES ($1, $2, $3, $4, $5, $6, ROUND($5::numeric * $6::numeric, 2), $7, $8, $9, $10)
       RETURNING id`,
      [
        empresaId,
        datos.contratoId,
        datos.conceptoId,
        datos.periodoId,
        datos.cantidad,
        datos.montoUnitario,
        datos.fechaNovedad,
        datos.observacion ?? null,
        datos.estado,
        usuarioId ?? null,
      ]
    );

    return res.rows[0].id;
  });
  return obtenerNovedad(id, empresaId);
}

export async function actualizarNovedad(id, datos, { empresaId }) {
  await withTransaction(async (client) => {
    const actual = await obtenerNovedadBase(client, id, empresaId);
    if (!['PENDIENTE', 'RECHAZADA'].includes(actual.estado)) {
      throw fallar(400, 'Solo se pueden editar novedades pendientes o rechazadas.');
    }

    const periodoId = datos.periodoId ?? actual.periodo_id;
    await validarPeriodoBorrador(client, empresaId, periodoId);
    if (datos.conceptoId) {
      await validarConcepto(client, empresaId, datos.conceptoId);
    }

    const campos = [];
    const valores = [];
    function agregar(columna, valor) {
      valores.push(valor);
      campos.push(`${columna} = $${valores.length}`);
      return valores.length;
    }

    let indiceCantidad;
    let indiceUnitario;
    if (datos.cantidad !== undefined) indiceCantidad = agregar('cantidad', datos.cantidad);
    if (datos.montoUnitario !== undefined) {
      indiceUnitario = agregar('monto_unitario', datos.montoUnitario);
    }
    if (indiceCantidad || indiceUnitario) {
      const cantidad = indiceCantidad ? `$${indiceCantidad}` : 'cantidad';
      const unitario = indiceUnitario ? `$${indiceUnitario}` : 'monto_unitario';
      campos.push(`monto_total = ROUND(${cantidad} * ${unitario}, 2)`);
    }
    if (datos.fechaNovedad !== undefined) agregar('fecha_novedad', datos.fechaNovedad);
    if (datos.observacion !== undefined) agregar('observacion', datos.observacion);
    if (datos.conceptoId !== undefined) agregar('concepto_id', datos.conceptoId);
    if (datos.periodoId !== undefined) agregar('periodo_id', datos.periodoId);

    if (campos.length === 0) throw fallar(400, 'No se indicaron campos para actualizar.');

    valores.push(id, empresaId);
    await client.query(
      `UPDATE novedad SET ${campos.join(', ')} WHERE id = $${valores.length - 1} AND empresa_id = $${valores.length}`,
      valores
    );

  });
  return obtenerNovedad(id, empresaId);
}

export async function cambiarEstadoNovedad(id, estado, { empresaId, usuarioId }) {
  await withTransaction(async (client) => {
    const actual = await obtenerNovedadBase(client, id, empresaId);
    if (
      ['APROBADA', 'RECHAZADA'].includes(estado) &&
      actual.registrado_por &&
      String(actual.registrado_por) === String(usuarioId)
    ) {
      throw fallar(409, 'Quien registra una novedad no puede aprobarla ni rechazarla.');
    }
    await client.query(
       `UPDATE novedad
        SET estado = $3::estado_novedad,
            aprobado_por = CASE
              WHEN $3::estado_novedad IN ('APROBADA', 'RECHAZADA') THEN $4::uuid
              ELSE NULL
            END
        WHERE id = $1 AND empresa_id = $2`,
      [id, empresaId, estado, usuarioId ?? null]
    );
  });
  return obtenerNovedad(id, empresaId);
}

export async function eliminarNovedad(id, empresaId) {
  return withTransaction(async (client) => {
    const actual = await obtenerNovedadBase(client, id, empresaId);
    if (!['PENDIENTE', 'RECHAZADA'].includes(actual.estado)) {
      throw fallar(400, 'No se puede eliminar una novedad aprobada o aplicada.');
    }
    await client.query('DELETE FROM novedad WHERE id = $1 AND empresa_id = $2', [id, empresaId]);
    return { id };
  });
}

export async function listarRegistrosHoras(empresaId, filtros = {}) {
  const condiciones = ['rh.empresa_id = $1'];
  const valores = [empresaId];

  if (filtros.estado) {
    valores.push(filtros.estado);
    condiciones.push(`rh.estado = $${valores.length}`);
  }
  if (filtros.contratoId) {
    valores.push(filtros.contratoId);
    condiciones.push(`rh.contrato_id = $${valores.length}`);
  }
  if (filtros.periodoId) {
    valores.push(filtros.periodoId);
    condiciones.push(`rh.periodo_id = $${valores.length}`);
  }

  const res = await pool.query(
    `${SELECT_HORA} WHERE ${condiciones.join(' AND ')} ORDER BY rh.created_at DESC, rh.fecha DESC`,
    valores
  );
  return res.rows;
}

export async function obtenerRegistroHoras(id, empresaId) {
  const res = await pool.query(
    `${SELECT_HORA} WHERE rh.id = $1 AND rh.empresa_id = $2`,
    [id, empresaId]
  );
  return res.rows[0] ?? null;
}

async function validarTopeHoras(client, empresaId, contratoId, fecha, horas, idExcluido = null) {
  const parametros = [empresaId, contratoId, fecha];
  let condicionExclusion = '';
  if (idExcluido) {
    parametros.push(idExcluido);
    condicionExclusion = ` AND id <> $${parametros.length}`;
  }
  const res = await client.query(
    `SELECT COALESCE(SUM(horas), 0) AS total
     FROM registro_horas
     WHERE empresa_id = $1 AND contrato_id = $2 AND fecha = $3${condicionExclusion}`,
    parametros
  );
  if (Number(res.rows[0].total) + Number(horas) > 24) {
    throw fallar(400, 'El total de horas por contrato y día no puede superar 24.');
  }
}

export async function crearRegistroHoras(datos, { empresaId, usuarioId }) {
  const id = await withTransaction(async (client) => {
    await validarContrato(client, empresaId, datos.contratoId);
    await validarPeriodoBorrador(client, empresaId, datos.periodoId);
    await validarTopeHoras(client, empresaId, datos.contratoId, datos.fecha, datos.horas);

    const res = await client.query(
      `INSERT INTO registro_horas (
         empresa_id, contrato_id, periodo_id, fecha, tipo_hora,
         horas, factor_recargo, descripcion, estado, registrado_por
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        empresaId,
        datos.contratoId,
        datos.periodoId,
        datos.fecha,
        datos.tipoHora,
        datos.horas,
        datos.factorRecargo,
        datos.descripcion ?? null,
        datos.estado,
        usuarioId ?? null,
      ]
    );

    return res.rows[0].id;
  });
  return obtenerRegistroHoras(id, empresaId);
}

export async function actualizarRegistroHoras(id, datos, { empresaId }) {
  await withTransaction(async (client) => {
    const actual = await obtenerRegistroHorasBase(client, id, empresaId);
    if (!['PENDIENTE', 'RECHAZADO'].includes(actual.estado)) {
      throw fallar(400, 'Solo se pueden editar registros pendientes o rechazados.');
    }

    const periodoId = datos.periodoId ?? actual.periodo_id;
    await validarPeriodoBorrador(client, empresaId, periodoId);

    const campos = [];
    const valores = [];
    function agregar(columna, valor) {
      valores.push(valor);
      campos.push(`${columna} = $${valores.length}`);
    }

    if (datos.fecha !== undefined) agregar('fecha', datos.fecha);
    if (datos.tipoHora !== undefined) agregar('tipo_hora', datos.tipoHora);
    if (datos.horas !== undefined) agregar('horas', datos.horas);
    if (datos.factorRecargo !== undefined) agregar('factor_recargo', datos.factorRecargo);
    if (datos.descripcion !== undefined) agregar('descripcion', datos.descripcion);
    if (datos.periodoId !== undefined) agregar('periodo_id', datos.periodoId);

    if (campos.length === 0) throw fallar(400, 'No se indicaron campos para actualizar.');

    const fecha = datos.fecha ?? actual.fecha;
    const horas = datos.horas ?? actual.horas;
    await validarTopeHoras(client, empresaId, actual.contrato_id, fecha, horas, id);

    valores.push(id, empresaId);
    await client.query(
      `UPDATE registro_horas SET ${campos.join(', ')} WHERE id = $${valores.length - 1} AND empresa_id = $${valores.length}`,
      valores
    );

  });
  return obtenerRegistroHoras(id, empresaId);
}

export async function cambiarEstadoRegistroHoras(id, estado, { empresaId, usuarioId }) {
  await withTransaction(async (client) => {
    const actual = await obtenerRegistroHorasBase(client, id, empresaId);
    if (
      ['APROBADO', 'RECHAZADO'].includes(estado) &&
      actual.registrado_por &&
      String(actual.registrado_por) === String(usuarioId)
    ) {
      throw fallar(409, 'Quien registra las horas no puede aprobarlas ni rechazarlas.');
    }
    await client.query(
       `UPDATE registro_horas
        SET estado = $3::estado_registro_horas,
            aprobado_por = CASE
              WHEN $3::estado_registro_horas IN ('APROBADO', 'RECHAZADO') THEN $4::uuid
              ELSE NULL
            END
        WHERE id = $1 AND empresa_id = $2`,
      [id, empresaId, estado, usuarioId ?? null]
    );
  });
  return obtenerRegistroHoras(id, empresaId);
}

export async function eliminarRegistroHoras(id, empresaId) {
  return withTransaction(async (client) => {
    const actual = await obtenerRegistroHorasBase(client, id, empresaId);
    if (!['PENDIENTE', 'RECHAZADO'].includes(actual.estado)) {
      throw fallar(400, 'No se puede eliminar un registro aprobado o procesado.');
    }
    await client.query('DELETE FROM registro_horas WHERE id = $1 AND empresa_id = $2', [id, empresaId]);
    return { id };
  });
}
