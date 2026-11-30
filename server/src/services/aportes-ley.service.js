import { pool, withTransaction } from '../config/db.js';

const SELECT_AFILIACION = `
  SELECT a.*,
         c.persona_id,
         p.primer_nombre,
         p.primer_apellido,
         p.cedula,
         t.codigo AS tipo_codigo,
         t.nombre AS tipo_nombre,
         json_build_object(
           'id', p.id,
           'cedula', p.cedula,
           'primer_nombre', p.primer_nombre,
           'primer_apellido', p.primer_apellido
         ) AS persona,
         json_build_object('id', t.id, 'codigo', t.codigo, 'nombre', t.nombre) AS tipo_aporte
  FROM afiliacion_ley a
  INNER JOIN contrato c ON c.id = a.contrato_id
  INNER JOIN persona p ON p.id = c.persona_id
  INNER JOIN tipo_aporte_ley t ON t.id = a.tipo_aporte_id
`;

function fallar(status, mensaje) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

async function obtenerParametro(id) {
  const res = await pool.query(
    `SELECT pa.*, ta.codigo AS tipo, ta.nombre AS tipo_nombre,
            (pa.empresa_id IS NULL) AS es_global
     FROM parametro_aporte_ley pa
     INNER JOIN tipo_aporte_ley ta ON ta.id = pa.tipo_aporte_id
     WHERE pa.id = $1`,
    [id]
  );
  return res.rows[0] ?? null;
}

async function validarTipoAporte(client, tipoAporteId) {
  const res = await client.query(
    'SELECT id, activo FROM tipo_aporte_ley WHERE id = $1',
    [tipoAporteId]
  );
  if (res.rowCount === 0) throw fallar(400, 'El tipo de aporte indicado no existe.');
  if (!res.rows[0].activo) throw fallar(400, 'El tipo de aporte indicado está inactivo.');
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

export async function listarTiposAporte() {
  const res = await pool.query(
    `SELECT ta.id, ta.pais_id, ta.codigo, ta.nombre, ta.concepto_deduccion_id,
            ta.concepto_patronal_id, ta.activo,
            cd.nombre AS concepto_deduccion_nombre,
            cp.nombre AS concepto_patronal_nombre
     FROM tipo_aporte_ley ta
     LEFT JOIN concepto cd ON cd.id = ta.concepto_deduccion_id
     LEFT JOIN concepto cp ON cp.id = ta.concepto_patronal_id
     ORDER BY ta.id`
  );
  return res.rows;
}

export async function listarParametrosAporte(empresaId) {
  const res = await pool.query(
    `SELECT pa.*, ta.codigo AS tipo, ta.nombre AS tipo_nombre,
            (pa.empresa_id IS NULL) AS es_global
     FROM parametro_aporte_ley pa
     INNER JOIN tipo_aporte_ley ta ON ta.id = pa.tipo_aporte_id
     WHERE pa.empresa_id IS NULL OR pa.empresa_id = $1
     ORDER BY ta.codigo, pa.vigente_desde DESC, pa.id DESC`,
    [empresaId]
  );
  return res.rows;
}

async function validarSolapamiento(client, empresaId, datos, idExcluido = null) {
  const parametros = [
    datos.tipoAporteId,
    empresaId,
    datos.vigenteDesde,
    datos.vigenteHasta ?? null,
  ];
  let exclusion = '';
  if (idExcluido) {
    parametros.push(idExcluido);
    exclusion = ` AND id <> $${parametros.length}`;
  }

  const res = await client.query(
    `SELECT id FROM parametro_aporte_ley
     WHERE tipo_aporte_id = $1
       AND empresa_id = $2
       AND activo
       AND vigente_desde <= COALESCE($4, 'infinity'::date)
       AND (vigente_hasta IS NULL OR vigente_hasta >= $3)${exclusion}`,
    parametros
  );
  if (res.rowCount > 0) {
    throw fallar(
      409,
      'Ya existe un parámetro activo con vigencia solapada para ese aporte y empresa.'
    );
  }
}

export async function crearParametroAporte(datos, empresaId) {
  const id = await withTransaction(async (client) => {
    await validarTipoAporte(client, datos.tipoAporteId);
    await validarSolapamiento(client, empresaId, datos);

    const res = await client.query(
      `INSERT INTO parametro_aporte_ley (
         tipo_aporte_id, empresa_id, vigente_desde, vigente_hasta,
         porcentaje_empleado, porcentaje_patronal, tope_salario_base, activo
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id`,
      [
        datos.tipoAporteId,
        empresaId,
        datos.vigenteDesde,
        datos.vigenteHasta ?? null,
        datos.porcentajeEmpleado,
        datos.porcentajePatronal,
        datos.topeSalarioBase ?? null,
        datos.activo,
      ]
    );

    return res.rows[0].id;
  });
  return obtenerParametro(id);
}

export async function actualizarParametroAporte(id, datos, empresaId) {
  await withTransaction(async (client) => {
    const res = await client.query(
      'SELECT * FROM parametro_aporte_ley WHERE id = $1',
      [id]
    );
    if (res.rowCount === 0) throw fallar(404, 'El parámetro no fue encontrado.');
    if (res.rows[0].empresa_id !== empresaId) {
      throw fallar(400, 'Solo se pueden editar parámetros propios de la empresa; cree una sobrescritura.');
    }

    const actual = res.rows[0];
    const datosCompletos = {
      tipoAporteId: actual.tipo_aporte_id,
      vigenteDesde: datos.vigenteDesde ?? actual.vigente_desde,
      vigenteHasta: Object.prototype.hasOwnProperty.call(datos, 'vigenteHasta')
        ? datos.vigenteHasta
        : actual.vigente_hasta,
    };
    await validarSolapamiento(client, empresaId, datosCompletos, id);

    const campos = [];
    const valores = [];
    function agregar(columna, valor) {
      valores.push(valor);
      campos.push(`${columna} = $${valores.length}`);
    }

    if (datos.vigenteDesde !== undefined) agregar('vigente_desde', datos.vigenteDesde);
    if (Object.prototype.hasOwnProperty.call(datos, 'vigenteHasta')) {
      agregar('vigente_hasta', datos.vigenteHasta);
    }
    if (datos.porcentajeEmpleado !== undefined) {
      agregar('porcentaje_empleado', datos.porcentajeEmpleado);
    }
    if (datos.porcentajePatronal !== undefined) {
      agregar('porcentaje_patronal', datos.porcentajePatronal);
    }
    if (Object.prototype.hasOwnProperty.call(datos, 'topeSalarioBase')) {
      agregar('tope_salario_base', datos.topeSalarioBase);
    }
    if (datos.activo !== undefined) agregar('activo', datos.activo);

    if (campos.length === 0) throw fallar(400, 'No se indicaron campos para actualizar.');

    valores.push(id, empresaId);
    await client.query(
      `UPDATE parametro_aporte_ley SET ${campos.join(', ')} WHERE id = $${valores.length - 1} AND empresa_id = $${valores.length}`,
      valores
    );

  });
  return obtenerParametro(id);
}

export async function listarAfiliaciones(empresaId, filtros = {}) {
  const condiciones = ['c.empresa_id = $1'];
  const valores = [empresaId];

  if (filtros.estado) {
    valores.push(filtros.estado);
    condiciones.push(`a.estado = $${valores.length}`);
  }
  if (filtros.contratoId) {
    valores.push(filtros.contratoId);
    condiciones.push(`a.contrato_id = $${valores.length}`);
  }
  if (filtros.tipoAporteId) {
    valores.push(filtros.tipoAporteId);
    condiciones.push(`a.tipo_aporte_id = $${valores.length}`);
  }
  if (filtros.personaId) {
    valores.push(filtros.personaId);
    condiciones.push(`c.persona_id = $${valores.length}`);
  }

  const res = await pool.query(
    `${SELECT_AFILIACION} WHERE ${condiciones.join(' AND ')} ORDER BY a.fecha_afiliacion DESC, a.id DESC`,
    valores
  );
  return res.rows;
}

export async function obtenerAfiliacion(id, empresaId, personaId = null) {
  const valores = [id, empresaId];
  let condicionPersona = '';
  if (personaId) {
    valores.push(personaId);
    condicionPersona = ` AND c.persona_id = $${valores.length}`;
  }
  const res = await pool.query(
    `${SELECT_AFILIACION} WHERE a.id = $1 AND c.empresa_id = $2${condicionPersona}`,
    valores
  );
  return res.rows[0] ?? null;
}

async function obtenerAfiliacionBase(client, id, empresaId) {
  const res = await client.query(
    `${SELECT_AFILIACION} WHERE a.id = $1 AND c.empresa_id = $2`,
    [id, empresaId]
  );
  if (res.rowCount === 0) throw fallar(404, 'La afiliación no fue encontrada.');
  return res.rows[0];
}

async function validarAfiliacionDuplicada(client, contratoId, tipoAporteId, idExcluido = null) {
  const parametros = [contratoId, tipoAporteId];
  let exclusion = '';
  if (idExcluido) {
    parametros.push(idExcluido);
    exclusion = ` AND id <> $${parametros.length}`;
  }
  const res = await client.query(
    `SELECT id FROM afiliacion_ley
     WHERE contrato_id = $1 AND tipo_aporte_id = $2
       AND estado IN ('ACTIVO', 'SUSPENDIDO')${exclusion}`,
    parametros
  );
  if (res.rowCount > 0) {
    throw fallar(409, 'El contrato ya tiene una afiliación activa para ese tipo de aporte.');
  }
}

export async function crearAfiliacion(datos, empresaId) {
  const id = await withTransaction(async (client) => {
    await validarContrato(client, empresaId, datos.contratoId);
    await validarTipoAporte(client, datos.tipoAporteId);
    await validarAfiliacionDuplicada(client, datos.contratoId, datos.tipoAporteId);

    const res = await client.query(
      `INSERT INTO afiliacion_ley (
         contrato_id, tipo_aporte_id, nro_afiliacion,
         fecha_afiliacion, fecha_baja, estado
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [
        datos.contratoId,
        datos.tipoAporteId,
        datos.nroAfiliacion ?? null,
        datos.fechaAfiliacion,
        datos.fechaBaja ?? null,
        datos.estado,
      ]
    );

    return res.rows[0].id;
  });
  return obtenerAfiliacion(id, empresaId);
}

export async function actualizarAfiliacion(id, datos, empresaId) {
  await withTransaction(async (client) => {
    const actual = await obtenerAfiliacionBase(client, id, empresaId);

    const campos = [];
    const valores = [];
    function agregar(columna, valor) {
      valores.push(valor);
      campos.push(`${columna} = $${valores.length}`);
    }

    if (datos.contratoId !== undefined) {
      await validarContrato(client, empresaId, datos.contratoId);
      agregar('contrato_id', datos.contratoId);
    }
    if (datos.tipoAporteId !== undefined) {
      await validarTipoAporte(client, datos.tipoAporteId);
      agregar('tipo_aporte_id', datos.tipoAporteId);
    }
    if (Object.prototype.hasOwnProperty.call(datos, 'nroAfiliacion')) {
      agregar('nro_afiliacion', datos.nroAfiliacion);
    }
    if (datos.fechaAfiliacion !== undefined) agregar('fecha_afiliacion', datos.fechaAfiliacion);
    if (Object.prototype.hasOwnProperty.call(datos, 'fechaBaja')) {
      agregar('fecha_baja', datos.fechaBaja);
    }
    if (datos.estado !== undefined) agregar('estado', datos.estado);

    if (campos.length === 0) throw fallar(400, 'No se indicaron campos para actualizar.');

    const contratoId = datos.contratoId ?? actual.contrato_id;
    const tipoAporteId = datos.tipoAporteId ?? actual.tipo_aporte_id;
    const estado = datos.estado ?? actual.estado;
    if (estado === 'ACTIVO' || estado === 'SUSPENDIDO') {
      await validarAfiliacionDuplicada(client, contratoId, tipoAporteId, id);
    }

    valores.push(id, empresaId);
    await client.query(
      `UPDATE afiliacion_ley SET ${campos.join(', ')} WHERE id = $${valores.length - 1} AND id IN (SELECT a.id FROM afiliacion_ley a INNER JOIN contrato c ON c.id = a.contrato_id WHERE c.empresa_id = $${valores.length})`,
      valores
    );

  });
  return obtenerAfiliacion(id, empresaId);
}

export async function eliminarAfiliacion(id, empresaId) {
  return withTransaction(async (client) => {
    await obtenerAfiliacionBase(client, id, empresaId);
    await client.query(
      `DELETE FROM afiliacion_ley
       WHERE id = $1
         AND id IN (SELECT a.id FROM afiliacion_ley a INNER JOIN contrato c ON c.id = a.contrato_id WHERE c.empresa_id = $2)`,
      [id, empresaId]
    );
    return { id };
  });
}
