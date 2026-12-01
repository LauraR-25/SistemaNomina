import { pool, withTransaction } from '../config/db.js';
import { calcularAportesLey, calcularNetoPagar, calcularSalarioPeriodo, calcularValorHora } from '../calculos/nomina.js';

function fallar(status, mensaje) { const error = new Error(mensaje); error.status = status; return error; }
function numero(valor, predeterminado = 0) { const n = typeof valor === 'number' ? valor : Number(valor); return Number.isFinite(n) ? n : predeterminado; }
function redondear(valor) { return Math.round((numero(valor) + Number.EPSILON) * 100) / 100; }
function fechaIso(valor) { if (!valor) return null; return typeof valor === 'string' ? valor.slice(0, 10) : valor.toISOString().slice(0, 10); }

async function obtenerPeriodo(client, periodoId, empresaId) {
  const res = await client.query('SELECT * FROM periodo_nomina WHERE id = $1 AND empresa_id = $2', [periodoId, empresaId]);
  if (!res.rows[0]) throw fallar(404, 'El período de nómina no fue encontrado.');
  return res.rows[0];
}

async function obtenerConcepto(client, empresaId, codigo) {
  const res = await client.query('SELECT * FROM concepto WHERE empresa_id = $1 AND codigo = $2 AND activo = TRUE', [empresaId, codigo]);
  return res.rows[0] ?? null;
}

async function obtenerEjecucionCompleta(client, ejecucionId) {
  const er = await client.query(`SELECT ep.*, pn.descripcion, pn.frecuencia, pn.fecha_inicio, pn.fecha_fin, pn.fecha_pago, pn.estado AS periodo_estado
    FROM ejecucion_prenomina ep INNER JOIN periodo_nomina pn ON pn.id = ep.periodo_id WHERE ep.id = $1`, [ejecucionId]);
  if (!er.rows[0]) return null;
  const fr = await client.query(`SELECT rp.*, c.persona_id, p.cedula, p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido
    FROM resultado_prenomina rp INNER JOIN contrato c ON c.id = rp.contrato_id INNER JOIN persona p ON p.id = c.persona_id
    WHERE rp.ejecucion_id = $1 ORDER BY p.primer_apellido, p.primer_nombre, p.cedula`, [ejecucionId]);
  const filas = [];
  for (const fila of fr.rows) {
    const dr = await client.query(`SELECT dp.*, co.codigo, co.nombre, co.tipo_concepto FROM detalle_prenomina dp
      INNER JOIN concepto co ON co.id = dp.concepto_id WHERE dp.resultado_id = $1 ORDER BY dp.origen, co.codigo`, [fila.id]);
    filas.push({
      id: fila.id, contrato_id: fila.contrato_id,
      empleado: { id: fila.persona_id, cedula: fila.cedula, primer_nombre: fila.primer_nombre, segundo_nombre: fila.segundo_nombre, primer_apellido: fila.primer_apellido, segundo_apellido: fila.segundo_apellido },
      nombre: [fila.primer_nombre, fila.segundo_nombre, fila.primer_apellido, fila.segundo_apellido].filter(Boolean).join(' '),
      salario_base_periodo: Number(fila.salario_base_periodo), asignaciones: Number(fila.total_asignaciones),
      deducciones: Number(fila.total_deducciones), total_aportes_patronales: Number(fila.total_aportes_patronales),
      neto: Number(fila.neto_a_pagar), observacion: fila.observacion, detalles: dr.rows,
    });
  }
  return { ejecucion: er.rows[0], filas };
}

async function ultimaEjecucion(client, periodoId) {
  const res = await client.query('SELECT id FROM ejecucion_prenomina WHERE periodo_id = $1 ORDER BY numero_ejecucion DESC LIMIT 1', [periodoId]);
  return res.rows[0] ? obtenerEjecucionCompleta(client, res.rows[0].id) : null;
}

async function insertarDetalle(client, resultadoId, linea) {
  await client.query(`INSERT INTO detalle_prenomina (
    resultado_id, concepto_id, naturaleza, cantidad, monto_unitario, monto_total, origen,
    cuota_prestamo_id, novedad_id, concepto_persona_id, parametro_aporte_id, base_calculo, tasa_aplicada
  ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`, [
    resultadoId, linea.concepto_id, linea.naturaleza, linea.cantidad ?? 1,
    linea.monto_unitario ?? linea.monto_total, linea.monto_total, linea.origen ?? null,
    linea.cuota_prestamo_id ?? null, linea.novedad_id ?? null, linea.concepto_persona_id ?? null,
    linea.parametro_aporte_id ?? null, linea.base_calculo ?? null, linea.tasa_aplicada ?? null,
  ]);
}

export async function listarPeriodosNomina(empresaId) {
  const res = empresaId
    ? await pool.query('SELECT * FROM periodo_nomina WHERE empresa_id = $1 ORDER BY created_at DESC', [empresaId])
    : await pool.query('SELECT * FROM periodo_nomina ORDER BY created_at DESC');
  return res.rows;
}

export async function obtenerPrenomina(periodoId, empresaId) {
  if (!empresaId) throw fallar(400, 'Debes indicar la empresa de la sesión (x-empresa-id).');
  return withTransaction(async (client) => { await obtenerPeriodo(client, periodoId, empresaId); return ultimaEjecucion(client, periodoId); });
}

export async function calcularPrenomina({ periodoId, empresaId, usuarioId }) {
  if (!empresaId) throw fallar(400, 'Debes indicar la empresa de la sesión (x-empresa-id).');
  return withTransaction(async (client) => {
    const periodo = await obtenerPeriodo(client, periodoId, empresaId);
    if (['ANULADO', 'PROCESADO', 'PAGADO'].includes(periodo.estado)) throw fallar(409, 'No se puede calcular un período procesado, pagado o anulado.');
    const inicio = fechaIso(periodo.fecha_inicio);
    const fin = fechaIso(periodo.fecha_fin);
    const nro = await client.query('SELECT COALESCE(MAX(numero_ejecucion), 0) AS numero FROM ejecucion_prenomina WHERE periodo_id = $1', [periodoId]);
    const numeroEjecucion = Number(nro.rows[0].numero) + 1;
    const er = await client.query(`INSERT INTO ejecucion_prenomina (
      empresa_id, periodo_id, numero_ejecucion, estado, observacion, calculado_por, fecha_calculo
    ) VALUES ($1,$2,$3,'CALCULADA','Cálculo generado por el motor de nómina',$4,now()) RETURNING id`, [empresaId, periodoId, numeroEjecucion, usuarioId ?? null]);
    const ejecucionId = er.rows[0].id;
    if (periodo.estado === 'BORRADOR') await client.query(`UPDATE periodo_nomina SET estado = 'PRENOMINA' WHERE id = $1 AND empresa_id = $2`, [periodoId, empresaId]);

    const conceptoSalario = await obtenerConcepto(client, empresaId, 'SAL_BASE');
    if (!conceptoSalario) throw fallar(400, 'No existe el concepto activo SAL_BASE en la empresa.');
    const conceptoExtra = await obtenerConcepto(client, empresaId, 'HE_DIURNA');
    const contratos = await client.query(`SELECT c.id, c.persona_id, c.tipo_pago, c.frecuencia_pago,
      p.cedula, p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido
      FROM contrato c INNER JOIN persona p ON p.id = c.persona_id
      WHERE c.empresa_id = $1 AND c.estado = 'VIGENTE' AND p.estado = 'ACTIVO'
        AND c.fecha_inicio <= $3::date AND (c.fecha_fin IS NULL OR c.fecha_fin >= $2::date)
      ORDER BY p.primer_apellido, p.primer_nombre, p.cedula`, [empresaId, inicio, fin]);

    for (const contrato of contratos.rows) {
      const sr = await client.query(`SELECT monto FROM contrato_salario WHERE contrato_id = $1
        AND vigente_desde <= $3::date AND (vigente_hasta IS NULL OR vigente_hasta >= $2::date)
        ORDER BY vigente_desde DESC LIMIT 1`, [contrato.id, inicio, fin]);
      if (!sr.rows[0]) throw fallar(400, `El contrato ${contrato.id} no tiene salario vigente para el período.`);
      const montoSalario = Number(sr.rows[0].monto);
      const hr = await client.query(`SELECT tipo_hora, horas, factor_recargo FROM registro_horas
        WHERE empresa_id = $1 AND contrato_id = $2 AND periodo_id = $3 AND estado = 'APROBADO'`, [empresaId, contrato.id, periodoId]);
      let horasOrdinarias = 0;
      let montoExtras = 0;
      for (const hora of hr.rows) {
        const cantidad = numero(hora.horas);
        if (hora.tipo_hora === 'ORDINARIA') horasOrdinarias += cantidad;
        else {
          const valorHora = contrato.tipo_pago === 'POR_HORA' ? montoSalario : calcularValorHora({ tipoPago: 'SALARIO_FIJO', monto: montoSalario });
          montoExtras += cantidad * valorHora * numero(hora.factor_recargo, 1.5);
        }
      }
      montoExtras = redondear(montoExtras);
      const salarioBase = redondear(calcularSalarioPeriodo({ tipoPago: contrato.tipo_pago, monto: montoSalario, frecuenciaPago: contrato.frecuencia_pago, horasOrdinarias }));
      const rr = await client.query(`INSERT INTO resultado_prenomina (
        ejecucion_id, contrato_id, salario_base_periodo, total_asignaciones, total_deducciones, total_aportes_patronales, neto_a_pagar
      ) VALUES ($1,$2,$3,0,0,0,0) RETURNING id`, [ejecucionId, contrato.id, salarioBase]);
      const resultadoId = rr.rows[0].id;
      const lineas = [{ tipoConcepto: conceptoSalario.tipo_concepto, naturaleza: conceptoSalario.naturaleza, monto: salarioBase }];
      const detalles = [{ concepto_id: conceptoSalario.id, naturaleza: conceptoSalario.naturaleza, monto_total: salarioBase, origen: 'SALARIO_BASE', cantidad: 1, monto_unitario: salarioBase }];
      if (montoExtras > 0) {
        if (!conceptoExtra) throw fallar(400, 'No existe el concepto activo HE_DIURNA para horas extra.');
        lineas.push({ tipoConcepto: conceptoExtra.tipo_concepto, naturaleza: conceptoExtra.naturaleza, monto: montoExtras });
        detalles.push({ concepto_id: conceptoExtra.id, naturaleza: conceptoExtra.naturaleza, monto_total: montoExtras, origen: 'HORAS_EXTRA', cantidad: hr.rows.filter(h => h.tipo_hora === 'EXTRA').reduce((t,h) => t + numero(h.horas), 0), monto_unitario: montoExtras });
      }

      const asignaciones = await client.query(`SELECT cp.id, cp.tipo_valor, cp.valor,
        co.id AS concepto_id, co.tipo_concepto, co.naturaleza, co.es_imponible
        FROM concepto_persona cp INNER JOIN concepto co ON co.id = cp.concepto_id
        WHERE cp.contrato_id = $1 AND cp.activo = TRUE AND co.activo = TRUE
          AND cp.fecha_inicio <= $3::date AND (cp.fecha_fin IS NULL OR cp.fecha_fin >= $2::date)`,
        [contrato.id, inicio, fin]);
      for (const asignacion of asignaciones.rows) {
        const monto = asignacion.tipo_valor === 'MONTO_FIJO'
          ? redondear(asignacion.valor)
          : redondear(salarioBase * numero(asignacion.valor) / 100);
        if (monto <= 0) continue;
        lineas.push({ tipoConcepto: asignacion.tipo_concepto, naturaleza: asignacion.naturaleza, monto });
        detalles.push({ concepto_id: asignacion.concepto_id, naturaleza: asignacion.naturaleza, monto_total: monto,
          origen: 'CONCEPTO_ASIGNADO', concepto_persona_id: asignacion.id, cantidad: 1, monto_unitario: monto });
      }

      const novedades = await client.query(`SELECT n.id, n.concepto_id, n.cantidad, n.monto_unitario, n.monto_total,
        co.tipo_concepto, co.naturaleza, co.es_imponible
        FROM novedad n INNER JOIN concepto co ON co.id = n.concepto_id
        WHERE n.empresa_id = $1 AND n.contrato_id = $2 AND n.estado = 'APROBADA'
          AND (n.periodo_id = $3 OR (n.periodo_id IS NULL AND n.fecha_novedad BETWEEN $4::date AND $5::date))`,
        [empresaId, contrato.id, periodoId, inicio, fin]);
      for (const novedad of novedades.rows) {
        const monto = redondear(novedad.monto_total);
        if (monto <= 0) continue;
        lineas.push({ tipoConcepto: novedad.tipo_concepto, naturaleza: novedad.naturaleza, monto });
        detalles.push({ concepto_id: novedad.concepto_id, naturaleza: novedad.naturaleza, monto_total: monto,
          origen: 'NOVEDAD', novedad_id: novedad.id, cantidad: numero(novedad.cantidad, 1), monto_unitario: numero(novedad.monto_unitario) });
      }

      let baseImponible = salarioBase + montoExtras;
      for (const asignacion of asignaciones.rows) {
        if (asignacion.es_imponible) baseImponible += asignacion.tipo_valor === 'MONTO_FIJO'
          ? redondear(asignacion.valor)
          : redondear(salarioBase * numero(asignacion.valor) / 100);
      }
      for (const novedad of novedades.rows) {
        if (novedad.es_imponible) baseImponible += redondear(novedad.monto_total);
      }
      baseImponible = redondear(baseImponible);

      const afiliaciones = await client.query(`SELECT a.id, ta.id AS tipo_aporte_id,
        ta.concepto_deduccion_id, ta.concepto_patronal_id
        FROM afiliacion_ley a INNER JOIN tipo_aporte_ley ta ON ta.id = a.tipo_aporte_id
        WHERE a.contrato_id = $1 AND a.estado = 'ACTIVO' AND ta.activo = TRUE
          AND a.fecha_afiliacion <= $3::date AND (a.fecha_baja IS NULL OR a.fecha_baja >= $2::date)`,
        [contrato.id, inicio, fin]);

      for (const afiliacion of afiliaciones.rows) {
        const parametros = await client.query(`SELECT * FROM parametro_aporte_ley
          WHERE tipo_aporte_id = $1 AND activo = TRUE AND (empresa_id = $2 OR empresa_id IS NULL)
            AND vigente_desde <= $4::date AND (vigente_hasta IS NULL OR vigente_hasta >= $3::date)
          ORDER BY (empresa_id = $2) DESC, vigente_desde DESC, id DESC LIMIT 1`,
          [afiliacion.tipo_aporte_id, empresaId, inicio, fin]);
        if (!parametros.rows[0]) continue;
        const parametro = parametros.rows[0];
        const baseAporte = redondear(Math.max(baseImponible, numero(parametro.piso_base)));
        const aporte = calcularAportesLey({ base: baseAporte, parametros: [{
          porcentajeEmpleado: parametro.porcentaje_empleado,
          porcentajePatronal: parametro.porcentaje_patronal,
          topeSalarioBase: parametro.tope_salario_base,
          activo: true,
        }] });

        if (aporte.totalEmpleado > 0 && afiliacion.concepto_deduccion_id) {
          const concepto = await client.query('SELECT tipo_concepto, naturaleza FROM concepto WHERE id = $1', [afiliacion.concepto_deduccion_id]);
          if (concepto.rows[0]) {
            lineas.push({ tipoConcepto: concepto.rows[0].tipo_concepto, naturaleza: concepto.rows[0].naturaleza, monto: aporte.totalEmpleado });
            detalles.push({ concepto_id: afiliacion.concepto_deduccion_id, naturaleza: concepto.rows[0].naturaleza,
              monto_total: aporte.totalEmpleado, origen: 'APORTE_LEY', parametro_aporte_id: parametro.id,
              base_calculo: baseAporte, tasa_aplicada: numero(parametro.porcentaje_empleado), cantidad: 1, monto_unitario: aporte.totalEmpleado });
          }
        }
        if (aporte.totalPatronal > 0 && afiliacion.concepto_patronal_id) {
          const concepto = await client.query('SELECT tipo_concepto, naturaleza FROM concepto WHERE id = $1', [afiliacion.concepto_patronal_id]);
          if (concepto.rows[0]) {
            lineas.push({ tipoConcepto: concepto.rows[0].tipo_concepto, naturaleza: concepto.rows[0].naturaleza, monto: aporte.totalPatronal });
            detalles.push({ concepto_id: afiliacion.concepto_patronal_id, naturaleza: concepto.rows[0].naturaleza,
              monto_total: aporte.totalPatronal, origen: 'APORTE_LEY', parametro_aporte_id: parametro.id,
              base_calculo: baseAporte, tasa_aplicada: numero(parametro.porcentaje_patronal), cantidad: 1, monto_unitario: aporte.totalPatronal });

          }
        }
      }

      const cuotas = await client.query(`SELECT cp.id, cp.monto_cuota, cp.monto_descontado, pr.concepto_id
        FROM cuota_prestamo cp INNER JOIN prestamo pr ON pr.id = cp.prestamo_id
        WHERE pr.empresa_id = $1 AND pr.contrato_id = $2 AND pr.estado = 'ACTIVO' AND cp.estado = 'PENDIENTE'
          AND (cp.periodo_id = $3 OR (cp.periodo_id IS NULL AND cp.fecha_vencimiento BETWEEN $4::date AND $5::date))`,
        [empresaId, contrato.id, periodoId, inicio, fin]);
      for (const cuota of cuotas.rows) {
        const monto = redondear(numero(cuota.monto_cuota) - numero(cuota.monto_descontado));
        if (monto <= 0) continue;
        const concepto = await client.query('SELECT tipo_concepto, naturaleza FROM concepto WHERE id = $1', [cuota.concepto_id]);
        if (!concepto.rows[0]) continue;
        lineas.push({ tipoConcepto: concepto.rows[0].tipo_concepto, naturaleza: concepto.rows[0].naturaleza, monto });
        detalles.push({ concepto_id: cuota.concepto_id, naturaleza: concepto.rows[0].naturaleza, monto_total: monto,
          origen: 'PRESTAMO', cuota_prestamo_id: cuota.id, cantidad: 1, monto_unitario: monto });
      }

      const resumen = calcularNetoPagar(lineas);
      const neto = redondear(Math.max(0, resumen.neto));
      const aportes = redondear(resumen.aportesPatronales);
      await client.query(`UPDATE resultado_prenomina SET salario_base_periodo = $1,
        total_asignaciones = $2, total_deducciones = $3,
        total_aportes_patronales = $4, neto_a_pagar = $5 WHERE id = $6`,
        [salarioBase, resumen.asignaciones, resumen.deducciones, aportes, neto, resultadoId]);
      for (const detalle of detalles) await insertarDetalle(client, resultadoId, detalle);
    }

    return obtenerEjecucionCompleta(client, ejecucionId);
  });
}

export async function aprobarPrenomina(periodoId, empresaId, usuarioId) {
  if (!empresaId) throw fallar(400, 'Debes indicar la empresa de la sesión (x-empresa-id).');
  return withTransaction(async (client) => {
    const periodo = await obtenerPeriodo(client, periodoId, empresaId);
    if (['ANULADO', 'PROCESADO', 'PAGADO'].includes(periodo.estado)) throw fallar(409, 'El período no admite aprobación de prenómina.');
    const ultima = await client.query('SELECT id, estado FROM ejecucion_prenomina WHERE periodo_id = $1 ORDER BY numero_ejecucion DESC LIMIT 1', [periodoId]);
    if (!ultima.rows[0]) throw fallar(409, 'Primero debe calcularse la prenómina.');
    if (ultima.rows[0].estado !== 'CALCULADA') throw fallar(409, 'Solo se puede aprobar una prenómina calculada.');
    await client.query(`UPDATE ejecucion_prenomina SET estado = 'APROBADA', aprobado_por = $2, fecha_aprobacion = now() WHERE id = $1`, [ultima.rows[0].id, usuarioId ?? null]);
    await client.query(`UPDATE periodo_nomina SET estado = 'PRENOMINA' WHERE id = $1 AND empresa_id = $2`, [periodoId, empresaId]);
    return obtenerEjecucionCompleta(client, ultima.rows[0].id);
  });
}

export async function descartarPrenomina(periodoId, empresaId) {
  if (!empresaId) throw fallar(400, 'Debes indicar la empresa de la sesión (x-empresa-id).');
  return withTransaction(async (client) => {
    const periodo = await obtenerPeriodo(client, periodoId, empresaId);
    if (['ANULADO', 'PROCESADO', 'PAGADO'].includes(periodo.estado)) throw fallar(409, 'El período no admite descarte de prenómina.');
    const ultima = await client.query('SELECT id, estado FROM ejecucion_prenomina WHERE periodo_id = $1 ORDER BY numero_ejecucion DESC LIMIT 1', [periodoId]);
    if (!ultima.rows[0]) throw fallar(409, 'No existe una prenómina para descartar.');
    if (ultima.rows[0].estado === 'APROBADA') throw fallar(409, 'No se puede descartar una prenómina aprobada.');
    await client.query(`UPDATE ejecucion_prenomina SET estado = 'DESCARTADA', observacion = 'Prenómina descartada' WHERE id = $1`, [ultima.rows[0].id]);
    await client.query(`UPDATE periodo_nomina SET estado = 'BORRADOR' WHERE id = $1 AND empresa_id = $2`, [periodoId, empresaId]);
    return obtenerEjecucionCompleta(client, ultima.rows[0].id);
  });
}




export async function procesarNomina({ periodoId, empresaId, usuarioId }) {
  if (!empresaId) {
    throw fallar(400, 'Debes indicar la empresa de la sesión (x-empresa-id).');
  }

  return withTransaction(async (client) => {
    const periodo = await obtenerPeriodo(client, periodoId, empresaId);
    if (periodo.estado !== 'PRENOMINA') {
      throw fallar(409, 'Solo se puede procesar un período con prenómina aprobada.');
    }

    const ejecucionRes = await client.query(
      `SELECT id
       FROM ejecucion_prenomina
       WHERE periodo_id = $1 AND estado = 'APROBADA'
       ORDER BY numero_ejecucion DESC
       LIMIT 1`,
      [periodoId]
    );
    if (!ejecucionRes.rows[0]) {
      throw fallar(409, 'Primero debe aprobarse la prenómina.');
    }
    const ejecucionId = ejecucionRes.rows[0].id;

    const recibosExistentes = await client.query(
      `SELECT id FROM recibo_pago
       WHERE periodo_id = $1 AND empresa_id = $2
       LIMIT 1`,
      [periodoId, empresaId]
    );
    if (recibosExistentes.rows[0]) {
      throw fallar(409, 'La nómina de este período ya fue procesada.');
    }

    const resultadosRes = await client.query(
      `SELECT * FROM resultado_prenomina
       WHERE ejecucion_id = $1
       ORDER BY contrato_id`,
      [ejecucionId]
    );
    if (resultadosRes.rows.length === 0) {
      throw fallar(409, 'La prenómina aprobada no tiene empleados calculados.');
    }

    let recibosGenerados = 0;
    for (const resultado of resultadosRes.rows) {
      const reciboRes = await client.query(
        `INSERT INTO recibo_pago (
           empresa_id, periodo_id, contrato_id, ejecucion_id,
           total_asignaciones, total_deducciones,
           total_aportes_patronales, neto_pagar,
           estado, fecha_emision
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'PENDIENTE',CURRENT_DATE)
         RETURNING id`,
        [
          empresaId,
          periodoId,
          resultado.contrato_id,
          ejecucionId,
          resultado.total_asignaciones,
          resultado.total_deducciones,
          resultado.total_aportes_patronales,
          resultado.neto_a_pagar,
        ]
      );
      const reciboId = reciboRes.rows[0].id;
      recibosGenerados += 1;

      const detallesRes = await client.query(
        `SELECT * FROM detalle_prenomina
         WHERE resultado_id = $1
         ORDER BY origen, concepto_id`,
        [resultado.id]
      );

      for (const detalle of detallesRes.rows) {
        await client.query(
          `INSERT INTO detalle_recibo (
             recibo_id, concepto_id, naturaleza, cantidad,
             monto_unitario, monto_total, cuota_prestamo_id,
             novedad_id, concepto_persona_id, parametro_aporte_id,
             base_calculo, tasa_aplicada
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [
            reciboId,
            detalle.concepto_id,
            detalle.naturaleza,
            detalle.cantidad,
            detalle.monto_unitario,
            detalle.monto_total,
            detalle.cuota_prestamo_id,
            detalle.novedad_id,
            detalle.concepto_persona_id,
            detalle.parametro_aporte_id,
            detalle.base_calculo,
            detalle.tasa_aplicada,
          ]
        );

        if (detalle.cuota_prestamo_id) {
          const cuotaRes = await client.query(
            `UPDATE cuota_prestamo
             SET monto_descontado = LEAST(
                   monto_cuota,
                   monto_descontado + $2::NUMERIC
                 ),
                 estado = 'DESCONTADA'
             WHERE id = $1 AND estado = 'PENDIENTE'
             RETURNING prestamo_id, monto_cuota, monto_descontado`,
            [detalle.cuota_prestamo_id, detalle.monto_total]
          );

          if (cuotaRes.rows[0]) {
            await client.query(
              `UPDATE prestamo
               SET saldo_pendiente = GREATEST(
                     0,
                     saldo_pendiente - $2::NUMERIC
                   )
               WHERE id = $1`,
              [cuotaRes.rows[0].prestamo_id, detalle.monto_total]
            );
          }
        }
      }
    }

    await client.query(
      `UPDATE novedad
       SET estado = 'APLICADA',
           aprobado_por = COALESCE(aprobado_por, $2::UUID)
       WHERE empresa_id = $1
         AND estado = 'APROBADA'
         AND (
           periodo_id = $3
           OR id IN (
             SELECT dp.novedad_id
             FROM detalle_prenomina dp
             INNER JOIN resultado_prenomina rp ON rp.id = dp.resultado_id
             WHERE rp.ejecucion_id = $4
               AND dp.novedad_id IS NOT NULL
           )
         )`,
      [empresaId, usuarioId ?? null, periodoId, ejecucionId]
    );

    await client.query(
      `UPDATE registro_horas
       SET estado = 'PROCESADO',
           aprobado_por = COALESCE(aprobado_por, $2::UUID)
       WHERE empresa_id = $1
         AND periodo_id = $3
         AND estado = 'APROBADO'`,
      [empresaId, usuarioId ?? null, periodoId]
    );

    await client.query(
      `UPDATE prestamo pr
       SET estado = 'PAGADO'
       WHERE pr.empresa_id = $1
         AND pr.estado = 'ACTIVO'
         AND pr.saldo_pendiente <= 0`,
      [empresaId]
    );

    await client.query(
      `UPDATE periodo_nomina
       SET estado = 'PROCESADO',
           procesado_por = $2::UUID,
           fecha_proceso = now()
       WHERE id = $1 AND empresa_id = $3`,
      [periodoId, usuarioId ?? null, empresaId]
    );

    return {
      periodo_id: periodoId,
      ejecucion_id: ejecucionId,
      estado: 'PROCESADO',
      recibos_generados: recibosGenerados,
    };
  });
}

export async function listarRecibos(empresaId, filtros = {}) {
  if (!empresaId) throw fallar(400, 'Debes indicar la empresa de la sesión (x-empresa-id).');

  const condiciones = ['rp.empresa_id = $1'];
  const valores = [empresaId];

  if (filtros.periodoId) {
    valores.push(filtros.periodoId);
    condiciones.push(`rp.periodo_id = $${valores.length}`);
  }
  if (filtros.estado) {
    valores.push(filtros.estado);
    condiciones.push(`rp.estado = $${valores.length}::estado_recibo`);
  }
  if (filtros.personaId) {
    valores.push(filtros.personaId);
    condiciones.push(`c.persona_id = $${valores.length}`);
  }

  const res = await pool.query(
    `SELECT rp.*,
            c.persona_id, c.cargo_id,
            p.cedula, p.primer_nombre, p.segundo_nombre,
            p.primer_apellido, p.segundo_apellido,
            cg.nombre AS cargo_nombre,
            pn.descripcion, pn.frecuencia, pn.fecha_inicio,
            pn.fecha_fin, pn.fecha_pago, pn.estado AS periodo_estado
     FROM recibo_pago rp
     INNER JOIN contrato c ON c.id = rp.contrato_id
     INNER JOIN persona p ON p.id = c.persona_id
     LEFT JOIN cargo cg ON cg.id = c.cargo_id
     INNER JOIN periodo_nomina pn ON pn.id = rp.periodo_id
     WHERE ${condiciones.join(' AND ')}
     ORDER BY pn.fecha_inicio DESC, p.primer_apellido, p.primer_nombre, p.cedula`,
    valores
  );

  return res.rows.map((row) => ({
    ...row,
    empleado: {
      id: row.persona_id,
      cedula: row.cedula,
      primer_nombre: row.primer_nombre,
      segundo_nombre: row.segundo_nombre,
      primer_apellido: row.primer_apellido,
      segundo_apellido: row.segundo_apellido,
    },
    nombre: [row.primer_nombre, row.segundo_nombre, row.primer_apellido, row.segundo_apellido]
      .filter(Boolean).join(' '),
    contrato: { id: row.contrato_id, cargo: row.cargo_nombre },
    periodo: {
      id: row.periodo_id,
      descripcion: row.descripcion,
      frecuencia: row.frecuencia,
      fecha_inicio: row.fecha_inicio,
      fecha_fin: row.fecha_fin,
      fecha_pago: row.fecha_pago,
      estado: row.periodo_estado,
    },
  }));
}

export async function obtenerRecibo(
  reciboId,
  empresaId,
  personaId = null,
  cliente = pool
) {
  if (!empresaId) throw fallar(400, 'Debes indicar la empresa de la sesión (x-empresa-id).');

  const valores = [reciboId, empresaId];
  let condicionPersona = '';
  if (personaId) {
    valores.push(personaId);
    condicionPersona = ` AND c.persona_id = $${valores.length}`;
  }
  const res = await cliente.query(
    `SELECT rp.*,
            c.persona_id, c.cargo_id,
            p.cedula, p.primer_nombre, p.segundo_nombre,
            p.primer_apellido, p.segundo_apellido,
            cg.nombre AS cargo_nombre,
            pn.descripcion, pn.frecuencia, pn.fecha_inicio,
            pn.fecha_fin, pn.fecha_pago, pn.estado AS periodo_estado
     FROM recibo_pago rp
     INNER JOIN contrato c ON c.id = rp.contrato_id
     INNER JOIN persona p ON p.id = c.persona_id
     LEFT JOIN cargo cg ON cg.id = c.cargo_id
     INNER JOIN periodo_nomina pn ON pn.id = rp.periodo_id
     WHERE rp.id = $1 AND rp.empresa_id = $2${condicionPersona}`,
    valores
  );
  if (!res.rows[0]) throw fallar(404, 'El recibo no fue encontrado.');

  const recibo = res.rows[0];
  const detallesRes = await cliente.query(
    `SELECT dr.*, co.codigo, co.nombre, co.tipo_concepto
     FROM detalle_recibo dr
     INNER JOIN concepto co ON co.id = dr.concepto_id
     WHERE dr.recibo_id = $1
     ORDER BY co.tipo_concepto, co.codigo`,
    [reciboId]
  );

  return {
    ...recibo,
    empleado: {
      id: recibo.persona_id,
      cedula: recibo.cedula,
      primer_nombre: recibo.primer_nombre,
      segundo_nombre: recibo.segundo_nombre,
      primer_apellido: recibo.primer_apellido,
      segundo_apellido: recibo.segundo_apellido,
    },
    nombre: [recibo.primer_nombre, recibo.segundo_nombre, recibo.primer_apellido, recibo.segundo_apellido]
      .filter(Boolean).join(' '),
    contrato: { id: recibo.contrato_id, cargo: recibo.cargo_nombre },
    periodo: {
      id: recibo.periodo_id,
      descripcion: recibo.descripcion,
      frecuencia: recibo.frecuencia,
      fecha_inicio: recibo.fecha_inicio,
      fecha_fin: recibo.fecha_fin,
      fecha_pago: recibo.fecha_pago,
      estado: recibo.periodo_estado,
    },
    conceptos: detallesRes.rows,
  };
}

export async function pagarRecibo({ reciboId, empresaId, usuarioId, datos }) {
  if (!empresaId) throw fallar(400, 'Debes indicar la empresa de la sesión (x-empresa-id).');

  return withTransaction(async (client) => {
    const reciboRes = await client.query(
      `SELECT rp.*, pn.estado AS periodo_estado,
              c.persona_id AS empleado_persona_id
       FROM recibo_pago rp
       INNER JOIN periodo_nomina pn ON pn.id = rp.periodo_id
       INNER JOIN contrato c ON c.id = rp.contrato_id
       WHERE rp.id = $1 AND rp.empresa_id = $2
       FOR UPDATE OF rp, pn`,
      [reciboId, empresaId]
    );
    if (!reciboRes.rows[0]) throw fallar(404, 'El recibo no fue encontrado.');

    const recibo = reciboRes.rows[0];
    if (recibo.estado === 'PAGADO') throw fallar(409, 'El recibo ya está pagado.');
    if (recibo.estado === 'ANULADO') throw fallar(409, 'No se puede pagar un recibo anulado.');
    if (recibo.periodo_estado !== 'PROCESADO') {
      throw fallar(409, 'El período debe estar procesado antes de registrar pagos.');
    }

    if (datos.cuentaBancariaId) {
      const cuentaRes = await client.query(
        `SELECT cb.id
         FROM cuenta_bancaria cb
         INNER JOIN persona p ON p.id = cb.persona_id
         WHERE cb.id = $1
           AND cb.activa = TRUE
           AND p.empresa_id = $2
           AND cb.persona_id = $3`,
        [datos.cuentaBancariaId, empresaId, recibo.empleado_persona_id]
      );
      if (!cuentaRes.rows[0]) {
        throw fallar(400, 'La cuenta bancaria no pertenece al empleado o no está activa.');
      }
    }

    const pagoRes = await client.query(
      `UPDATE recibo_pago
       SET estado = 'PAGADO',
           metodo_pago = $2::metodo_pago,
           referencia_pago = $3,
           cuenta_bancaria_id = $4::UUID,
           pagado_por = $5::UUID,
           fecha_pago = now()
       WHERE id = $1 AND empresa_id = $6 AND estado = 'PENDIENTE'
       RETURNING id`,
      [
        reciboId,
        datos.metodoPago,
        datos.referenciaPago,
        datos.cuentaBancariaId,
        usuarioId ?? null,
        empresaId,
      ]
    );
    if (pagoRes.rowCount !== 1) {
      throw fallar(409, 'El recibo ya no está pendiente de pago.');
    }

    const pendientesRes = await client.query(
      `SELECT COUNT(*) AS pendientes
       FROM recibo_pago
       WHERE periodo_id = $1
         AND empresa_id = $2
         AND estado = 'PENDIENTE'`,
      [recibo.periodo_id, empresaId]
    );

    if (Number(pendientesRes.rows[0].pendientes) === 0) {
      await client.query(
        `UPDATE periodo_nomina
         SET estado = 'PAGADO'
         WHERE id = $1 AND empresa_id = $2`,
        [recibo.periodo_id, empresaId]
      );
    }

    return obtenerRecibo(reciboId, empresaId, null, client);
  });
}

export async function obtenerDashboardNomina(empresaId) {
  if (!empresaId) throw fallar(400, 'Debes indicar la empresa de la sesión (x-empresa-id).');

  const periodosRes = await pool.query(
    `SELECT pn.id, pn.descripcion, pn.frecuencia, pn.fecha_inicio,
            pn.fecha_fin, pn.fecha_pago, pn.estado,
            COALESCE(COUNT(rp.id), 0) AS recibos_totales,
            COALESCE(COUNT(rp.id) FILTER (WHERE rp.estado = 'PENDIENTE'), 0) AS recibos_pendientes,
            COALESCE(COUNT(rp.id) FILTER (WHERE rp.estado = 'PAGADO'), 0) AS recibos_pagados,
            COALESCE(SUM(rp.neto_pagar), 0) AS total_nomina,
            COALESCE(SUM(rp.neto_pagar) FILTER (WHERE rp.estado = 'PAGADO'), 0) AS total_pagado
     FROM periodo_nomina pn
     LEFT JOIN recibo_pago rp ON rp.periodo_id = pn.id
     WHERE pn.empresa_id = $1
     GROUP BY pn.id
     ORDER BY pn.fecha_inicio DESC, pn.created_at DESC
     LIMIT 12`,
    [empresaId]
  );

  const generalesRes = await pool.query(
    `SELECT
       (SELECT COUNT(*) FROM persona WHERE empresa_id = $1 AND estado = 'ACTIVO') AS personas_activas,
       (SELECT COUNT(*) FROM periodo_nomina WHERE empresa_id = $1) AS periodos_totales,
       (SELECT COUNT(*) FROM recibo_pago WHERE empresa_id = $1) AS recibos_totales,
       (SELECT COUNT(*) FROM recibo_pago WHERE empresa_id = $1 AND estado = 'PENDIENTE') AS recibos_pendientes,
       (SELECT COUNT(*) FROM recibo_pago WHERE empresa_id = $1 AND estado = 'PAGADO') AS recibos_pagados,
       (SELECT COALESCE(SUM(neto_pagar), 0) FROM recibo_pago WHERE empresa_id = $1) AS nomina_total,
       (SELECT COALESCE(SUM(neto_pagar), 0) FROM recibo_pago WHERE empresa_id = $1 AND estado = 'PAGADO') AS nomina_pagada,
       (SELECT COUNT(*) FROM prestamo WHERE empresa_id = $1 AND estado = 'ACTIVO') AS prestamos_activos`,
    [empresaId]
  );

  const periodos = periodosRes.rows.map((periodo) => ({
    ...periodo,
    recibos_totales: Number(periodo.recibos_totales),
    recibos_pendientes: Number(periodo.recibos_pendientes),
    recibos_pagados: Number(periodo.recibos_pagados),
    total_nomina: Number(periodo.total_nomina),
    total_pagado: Number(periodo.total_pagado),
  }));

  const generales = generalesRes.rows[0];
  return {
    generales: {
      personas_activas: Number(generales.personas_activas),
      periodos_totales: Number(generales.periodos_totales),
      recibos_totales: Number(generales.recibos_totales),
      recibos_pendientes: Number(generales.recibos_pendientes),
      recibos_pagados: Number(generales.recibos_pagados),
      nomina_total: Number(generales.nomina_total),
      nomina_pagada: Number(generales.nomina_pagada),
      prestamos_activos: Number(generales.prestamos_activos),
    },
    periodos,
  };
}

async function validarSolapamientoPeriodo(client, empresaId, frecuencia, fechaInicio, fechaFin, excluirId = null) {
  const params = [empresaId, frecuencia, fechaInicio, fechaFin];
  let exclusion = '';
  if (excluirId) {
    params.push(excluirId);
    exclusion = ` AND id <> $${params.length}`;
  }
  const res = await client.query(
    `SELECT id
     FROM periodo_nomina
     WHERE empresa_id = $1
       AND frecuencia = $2::frecuencia_pago
       AND estado <> 'ANULADO'
       AND daterange(fecha_inicio, fecha_fin, '[]') && daterange($3::date, $4::date, '[]')
     ${exclusion}
     LIMIT 1`,
    params
  );
  if (res.rows[0]) {
    throw fallar(409, 'Ya existe un período solapado con la misma frecuencia.');
  }
}

export async function crearPeriodoNomina(datos, empresaId, usuarioId) {
  if (!empresaId) throw fallar(400, 'Debes indicar la empresa de la sesión (x-empresa-id).');
  return withTransaction(async (client) => {
    await validarSolapamientoPeriodo(client, empresaId, datos.frecuencia, datos.fechaInicio, datos.fechaFin);
    const res = await client.query(
      `INSERT INTO periodo_nomina (
         empresa_id, frecuencia, fecha_inicio, fecha_fin, fecha_pago,
         estado, descripcion, created_at
       )
       VALUES ($1,$2,$3,$4,$5,'BORRADOR',$6,now())
       RETURNING *`,
      [empresaId, datos.frecuencia, datos.fechaInicio, datos.fechaFin,
       datos.fechaPago, datos.descripcion]
    );
    void usuarioId;
    return res.rows[0];
  });
}

export async function actualizarPeriodoNomina(periodoId, datos, empresaId) {
  if (!empresaId) throw fallar(400, 'Debes indicar la empresa de la sesión (x-empresa-id).');
  return withTransaction(async (client) => {
    const actual = await obtenerPeriodo(client, periodoId, empresaId);
    if (!['BORRADOR', 'PRENOMINA'].includes(actual.estado)) {
      throw fallar(409, 'Solo se pueden editar períodos en borrador o prenómina.');
    }

    const siguiente = {
      descripcion: datos.descripcion ?? actual.descripcion,
      frecuencia: datos.frecuencia ?? actual.frecuencia,
      fechaInicio: datos.fechaInicio ?? fechaIso(actual.fecha_inicio),
      fechaFin: datos.fechaFin ?? fechaIso(actual.fecha_fin),
      fechaPago: Object.prototype.hasOwnProperty.call(datos, 'fechaPago')
        ? datos.fechaPago
        : (actual.fecha_pago ? fechaIso(actual.fecha_pago) : null),
    };

    await validarSolapamientoPeriodo(
      client,
      empresaId,
      siguiente.frecuencia,
      siguiente.fechaInicio,
      siguiente.fechaFin,
      periodoId
    );

    const res = await client.query(
      `UPDATE periodo_nomina
       SET descripcion = $1,
           frecuencia = $2,
           fecha_inicio = $3,
           fecha_fin = $4,
           fecha_pago = $5
       WHERE id = $6 AND empresa_id = $7
       RETURNING *`,
      [siguiente.descripcion, siguiente.frecuencia, siguiente.fechaInicio,
       siguiente.fechaFin, siguiente.fechaPago, periodoId, empresaId]
    );
    return res.rows[0];
  });
}

export async function cambiarEstadoPeriodoNomina(periodoId, estado, empresaId, usuarioId) {
  if (!empresaId) throw fallar(400, 'Debes indicar la empresa de la sesión (x-empresa-id).');
  return withTransaction(async (client) => {
    const actual = await obtenerPeriodo(client, periodoId, empresaId);
    const permitidos = {
      BORRADOR: ['PRENOMINA', 'ANULADO'],
      PRENOMINA: ['PROCESADO', 'ANULADO', 'BORRADOR'],
      PROCESADO: ['PAGADO'],
      PAGADO: [],
      ANULADO: [],
    };

    if (estado !== actual.estado && !permitidos[actual.estado]?.includes(estado)) {
      throw fallar(409, `No se puede cambiar un período de ${actual.estado} a ${estado}.`);
    }

    if (estado === 'PRENOMINA') {
      const ejecucion = await client.query(
        `SELECT id FROM ejecucion_prenomina
         WHERE periodo_id = $1 AND estado = 'APROBADA'
         LIMIT 1`,
        [periodoId]
      );
      if (actual.estado === 'BORRADOR' && !ejecucion.rows[0]) {
        // Permite iniciar prenómina antes de aprobarla.
      }
    }

    const res = await client.query(
      `UPDATE periodo_nomina
       SET estado = $1,
           procesado_por = CASE
             WHEN $1 IN ('PROCESADO', 'PAGADO') THEN COALESCE($2::uuid, procesado_por)
             ELSE procesado_por
           END,
           fecha_proceso = CASE
             WHEN $1 = 'PROCESADO' THEN now()
             ELSE fecha_proceso
           END
       WHERE id = $3 AND empresa_id = $4
       RETURNING *`,
      [estado, usuarioId ?? null, periodoId, empresaId]
    );
    return res.rows[0];
  });
}

export async function anularPeriodoNomina(periodoId, empresaId) {
  return cambiarEstadoPeriodoNomina(periodoId, 'ANULADO', empresaId, null);
}
