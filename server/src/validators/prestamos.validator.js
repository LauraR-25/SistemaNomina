const ESTADOS_CUOTA = new Set(['PENDIENTE', 'DESCONTADA', 'CONDONADA']);
const ESTADOS_PRESTAMO = new Set(['SOLICITADO', 'ACTIVO', 'PAGADO', 'ANULADO']);

function texto(valor) {
  return String(valor ?? '').trim();
}

function tiene(body, clave) {
  return Object.prototype.hasOwnProperty.call(body, clave);
}

function uuidValido(valor) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    texto(valor)
  );
}

function fechaValida(valor) {
  const fechaTexto = texto(valor);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaTexto)) return null;
  const fecha = new Date(`${fechaTexto}T00:00:00Z`);
  if (Number.isNaN(fecha.getTime())) return null;
  return fecha.toISOString().slice(0, 10) === fechaTexto ? fechaTexto : null;
}

function numeroPositivo(valor) {
  if (valor === '' || valor === null || valor === undefined) return null;
  const numero = Number(valor);
  if (!Number.isFinite(numero) || numero <= 0) return null;
  return numero;
}

function enteroPositivo(valor) {
  const numero = numeroPositivo(valor);
  return numero !== null && Number.isInteger(numero) ? numero : null;
}

function resultado(errores, datos) {
  return { valido: errores.length === 0, errores, datos };
}

export function validarConsultaPrestamos(query = {}) {
  const errores = [];
  const datos = {
    estado: texto(query.estado) || null,
    empresaId: texto(query.empresaId) || null,
  };

  if (datos.estado && !ESTADOS_PRESTAMO.has(datos.estado)) {
    errores.push('El estado indicado no es válido.');
  }

  return resultado(errores, datos);
}

export function validarCrearPrestamo(body = {}) {
  const errores = [];
  const datos = {};

  const contratoId = texto(body.contrato_id ?? body.contratoId);
  if (!uuidValido(contratoId)) errores.push('Debes indicar un contrato válido.');
  else datos.contratoId = contratoId;

  const conceptoId = texto(body.concepto_id ?? body.conceptoId);
  if (!uuidValido(conceptoId)) errores.push('Debes indicar un concepto de descuento válido.');
  else datos.conceptoId = conceptoId;

  const monto = numeroPositivo(body.monto_aprobado ?? body.monto_total ?? body.monto);
  if (monto === null) errores.push('El monto aprobado debe ser mayor a cero.');
  else datos.montoAprobado = Math.round(monto * 100) / 100;

  const nroCuotas = enteroPositivo(body.nro_cuotas ?? body.cuotas);
  if (nroCuotas === null) errores.push('El número de cuotas debe ser un entero mayor a cero.');
  else datos.nroCuotas = nroCuotas;

  if (monto !== null && nroCuotas !== null && monto < nroCuotas * 0.01) {
    errores.push('El monto debe permitir cuotas de al menos 0.01.');
  }

  const modalidad = texto(body.modalidad_descuento ?? 'CUOTA_FIJA');
  if (modalidad !== 'CUOTA_FIJA') {
    errores.push('La modalidad de descuento debe ser CUOTA_FIJA.');
  }
  datos.modalidadDescuento = 'CUOTA_FIJA';

  const fechaAprobacion = fechaValida(body.fecha_aprobacion ?? body.fecha_solicitud);
  if (!fechaAprobacion) errores.push('fecha_aprobacion es obligatoria y debe tener formato YYYY-MM-DD.');
  else datos.fechaAprobacion = fechaAprobacion;

  const fechaInicio = fechaValida(body.fecha_inicio_descuento);
  if (!fechaInicio) {
    errores.push('fecha_inicio_descuento es obligatoria y debe tener formato YYYY-MM-DD.');
  } else {
    datos.fechaInicioDescuento = fechaInicio;
  }

  const estado = texto(body.estado ?? 'SOLICITADO');
  if (estado !== 'SOLICITADO') errores.push('Un préstamo nuevo solo puede crearse como SOLICITADO.');
  datos.estado = 'SOLICITADO';

  if (tiene(body, 'observacion')) {
    datos.observacion = texto(body.observacion).slice(0, 250) || null;
  }

  return resultado(errores, datos);
}

export function validarAnularPrestamo(body = {}, actual = {}) {
  const errores = [];
  const estado = texto(body.estado);

  if (estado !== 'ANULADO') errores.push('La única transición permitida es ANULADO.');
  if (['ANULADO', 'PAGADO'].includes(texto(actual.estado))) {
    errores.push('El préstamo ya no se puede anular.');
  }

  return resultado(errores, { estado: 'ANULADO' });
}

export function validarConsultaCuotas(query = {}) {
  const errores = [];
  const estado = texto(query.estado) || null;
  if (estado && !ESTADOS_CUOTA.has(estado)) {
    errores.push('El estado indicado no es válido.');
  }
  return resultado(errores, { estado });
}

export function validarActualizarCuota(body = {}, actual = {}) {
  const errores = [];
  const datos = {};
  const permitidas = ['fecha_vencimiento', 'monto_cuota', 'estado'];

  if (!permitidas.some((clave) => tiene(body, clave))) {
    errores.push('No se indicaron campos para actualizar.');
  }

  if (texto(actual.estado) !== 'PENDIENTE') {
    errores.push('Solo se pueden editar cuotas pendientes.');
  }

  if (tiene(body, 'estado')) {
    const estado = texto(body.estado);
    if (estado !== 'CONDONADA') {
      errores.push('El estado de la cuota solo puede cambiarse a CONDONADA.');
    } else {
      datos.estado = 'CONDONADA';
    }
  }

  if (tiene(body, 'fecha_vencimiento')) {
    const fecha = fechaValida(body.fecha_vencimiento);
    if (!fecha) errores.push('fecha_vencimiento debe tener formato YYYY-MM-DD.');
    else datos.fechaVencimiento = fecha;
  }

  if (tiene(body, 'monto_cuota')) {
    const monto = numeroPositivo(body.monto_cuota);
    if (monto === null) errores.push('monto_cuota debe ser mayor a cero.');
    else datos.montoCuota = Math.round(monto * 100) / 100;
  }

  return resultado(errores, datos);
}
