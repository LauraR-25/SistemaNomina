export function validarConsultaNomina(query = {}) {
  const errores = [];
  if (query.empresaId && typeof query.empresaId !== 'string') {
    errores.push('empresaId debe ser un texto válido.');
  }
  return {
    valido: errores.length === 0,
    errores,
    datos: { empresaId: query.empresaId || null },
  };
}

const METODOS_PAGO = new Set(['TRANSFERENCIA', 'PAGO_MOVIL', 'EFECTIVO', 'CHEQUE']);

function texto(valor, longitud = 100) {
  if (valor === undefined || valor === null) return null;
  return String(valor).trim().slice(0, longitud) || null;
}

export function validarPagoRecibo(body = {}) {
  const errores = [];
  const metodoPago = texto(body.metodo_pago ?? body.metodoPago, 30)?.toUpperCase() ?? null;
  const referenciaPago = texto(body.referencia_pago ?? body.referenciaPago, 100);
  const cuentaBancariaId = texto(body.cuenta_bancaria_id ?? body.cuentaBancariaId, 36);

  if (!metodoPago) {
    errores.push('El método de pago es obligatorio.');
  } else if (!METODOS_PAGO.has(metodoPago)) {
    errores.push('El método de pago no es válido.');
  }

  if (metodoPago === 'TRANSFERENCIA' || metodoPago === 'PAGO_MOVIL') {
    if (!referenciaPago) errores.push('La referencia de pago es obligatoria para transferencias y Pago Móvil.');
  }

  return {
    valido: errores.length === 0,
    errores,
    datos: { metodoPago, referenciaPago, cuentaBancariaId },
  };
}

export function validarConsultaRecibos(query = {}) {
  const estados = new Set(['PENDIENTE', 'PAGADO', 'ANULADO']);
  const errores = [];
  const periodoId = texto(query.periodoId ?? query.periodo_id, 36);
  const estado = texto(query.estado, 20)?.toUpperCase() || null;

  if (estado && !estados.has(estado)) {
    errores.push('El estado del recibo no es válido.');
  }

  return {
    valido: errores.length === 0,
    errores,
    datos: { periodoId, estado },
  };
}

const FRECUENCIAS_PERIODO = new Set(['SEMANAL', 'QUINCENAL', 'MENSUAL']);
const ESTADOS_PERIODO = new Set(['BORRADOR', 'PRENOMINA', 'PROCESADO', 'PAGADO', 'ANULADO']);

function fechaISO(valor) {
  if (valor === undefined || valor === null) return null;
  const textoValor = String(valor).trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(textoValor) ? textoValor : null;
}

export function validarPeriodo(body = {}, actual = null) {
  const errores = [];
  const descripcion = texto(body.descripcion, 200);
  const frecuencia = texto(body.frecuencia ?? body.frecuencia_pago, 20)?.toUpperCase() ?? actual?.frecuencia ?? null;
  const fechaInicio = fechaISO(body.fecha_inicio ?? body.fechaInicio);
  const fechaFin = fechaISO(body.fecha_fin ?? body.fechaFin);
  const fechaPago = fechaISO(body.fecha_pago ?? body.fechaPago);

  if (!descripcion) errores.push('La descripción del período es obligatoria.');
  if (!frecuencia || !FRECUENCIAS_PERIODO.has(frecuencia)) errores.push('La frecuencia indicada no es válida.');
  if (!fechaInicio) errores.push('La fecha de inicio es obligatoria.');
  if (!fechaFin) errores.push('La fecha de fin es obligatoria.');
  if (fechaInicio && fechaFin && fechaFin < fechaInicio) errores.push('La fecha de fin no puede ser anterior a la fecha de inicio.');
  if (fechaPago && fechaInicio && fechaPago < fechaInicio) errores.push('La fecha de pago no puede ser anterior a la fecha de inicio.');

  return {
    valido: errores.length === 0,
    errores,
    datos: { descripcion, frecuencia, fechaInicio, fechaFin, fechaPago },
  };
}

export function validarEstadoPeriodo(body = {}, actual = null) {
  const errores = [];
  const estado = texto(body.estado, 20)?.toUpperCase();
  if (!estado || !ESTADOS_PERIODO.has(estado)) errores.push('El estado del período no es válido.');

  const estadoActual = actual?.estado ?? 'BORRADOR';
  const permitidos = {
    BORRADOR: ['PRENOMINA', 'ANULADO'],
    PRENOMINA: ['PROCESADO', 'ANULADO', 'BORRADOR'],
    PROCESADO: ['PAGADO'],
    PAGADO: [],
    ANULADO: [],
  };
  if (estado && estado !== estadoActual && !permitidos[estadoActual]?.includes(estado)) {
    errores.push(`No se puede cambiar un período de ${estadoActual} a ${estado}.`);
  }

  return { valido: errores.length === 0, errores, datos: { estado } };
}