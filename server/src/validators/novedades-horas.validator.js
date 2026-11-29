const ESTADOS_NOVEDAD = new Set(['PENDIENTE', 'APROBADA', 'RECHAZADA', 'APLICADA']);
const ESTADOS_HORA = new Set(['PENDIENTE', 'APROBADO', 'RECHAZADO', 'PROCESADO']);
const TIPOS_HORA = new Set(['ORDINARIA', 'EXTRA']);

const TRANSICIONES_NOVEDAD = {
  PENDIENTE: ['APROBADA', 'RECHAZADA'],
  RECHAZADA: ['PENDIENTE'],
  APROBADA: [],
  APLICADA: [],
};

const TRANSICIONES_HORA = {
  PENDIENTE: ['APROBADO', 'RECHAZADO'],
  RECHAZADO: ['PENDIENTE'],
  APROBADO: [],
  PROCESADO: [],
};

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

function numero(valor, permitirCero) {
  if (valor === '' || valor === null || valor === undefined) return null;
  const resultado = Number(valor);
  if (!Number.isFinite(resultado)) return null;
  if (permitirCero ? resultado < 0 : resultado <= 0) return null;
  return resultado;
}

function resultado(errores, datos) {
  return { valido: errores.length === 0, errores, datos };
}

export function validarConsultaNovedades(query = {}) {
  const errores = [];
  const datos = {
    estado: texto(query.estado) || null,
    contratoId: texto(query.contratoId) || null,
    periodoId: texto(query.periodoId) || null,
  };

  if (datos.estado && !ESTADOS_NOVEDAD.has(datos.estado)) {
    errores.push('El estado indicado no es válido.');
  }
  if (datos.contratoId && !uuidValido(datos.contratoId)) {
    errores.push('contratoId debe ser un identificador válido.');
  }
  if (datos.periodoId && !uuidValido(datos.periodoId)) {
    errores.push('periodoId debe ser un identificador válido.');
  }

  return resultado(errores, datos);
}

function validarCamposNovedad(body, errores, datos, { parcial }) {
  if (!parcial || tiene(body, 'contrato_id') || tiene(body, 'contratoId')) {
    const contratoId = texto(body.contrato_id ?? body.contratoId);
    if (!uuidValido(contratoId)) errores.push('Debes indicar un contrato válido.');
    else datos.contratoId = contratoId;
  }

  if (!parcial || tiene(body, 'concepto_id') || tiene(body, 'conceptoId')) {
    const conceptoId = texto(body.concepto_id ?? body.conceptoId);
    if (!uuidValido(conceptoId)) errores.push('Debes indicar un concepto válido.');
    else datos.conceptoId = conceptoId;
  }

  if (!parcial || tiene(body, 'periodo_id') || tiene(body, 'periodoId')) {
    const periodoId = texto(body.periodo_id ?? body.periodoId);
    if (!uuidValido(periodoId)) {
      errores.push('Debes indicar un período válido.');
    } else {
      datos.periodoId = periodoId;
    }
  }

  if (!parcial || tiene(body, 'fecha_novedad') || tiene(body, 'fecha')) {
    const fecha = fechaValida(body.fecha_novedad ?? body.fecha);
    if (!fecha) errores.push('La fecha de la novedad es obligatoria y debe tener formato YYYY-MM-DD.');
    else datos.fechaNovedad = fecha;
  }

  if (!parcial || tiene(body, 'cantidad')) {
    const cantidad = numero(body.cantidad ?? 1, false);
    if (cantidad === null) errores.push('La cantidad debe ser mayor a cero.');
    else datos.cantidad = cantidad;
  }

  if (
    !parcial ||
    tiene(body, 'monto_unitario') ||
    tiene(body, 'valor') ||
    tiene(body, 'monto')
  ) {
    const montoUnitario = numero(
      body.monto_unitario ?? body.valor ?? body.monto ?? 0,
      true
    );
    if (montoUnitario === null) errores.push('El monto unitario no puede ser negativo.');
    else datos.montoUnitario = montoUnitario;
  }

  if (tiene(body, 'observacion')) {
    const observacion = texto(body.observacion).slice(0, 250);
    datos.observacion = observacion || null;
  }

  return datos;
}

export function validarCrearNovedad(body = {}) {
  const errores = [];
  const datos = validarCamposNovedad(body, errores, {}, { parcial: false });

  const estado = texto(body.estado ?? 'PENDIENTE');
  if (estado !== 'PENDIENTE') {
    errores.push('Una novedad nueva solo puede registrarse como PENDIENTE.');
  }
  datos.estado = 'PENDIENTE';

  return resultado(errores, datos);
}

export function validarActualizarNovedad(body = {}, actual = {}) {
  const errores = [];

  if (!['PENDIENTE', 'RECHAZADA'].includes(texto(actual.estado))) {
    errores.push('Solo se pueden editar novedades pendientes o rechazadas.');
  }

  if (tiene(body, 'estado') && texto(body.estado) !== texto(actual.estado)) {
    errores.push('El estado se cambia con la ruta /novedades/:id/estado.');
  }

  const permitidas = [
    'concepto_id',
    'conceptoId',
    'periodo_id',
    'periodoId',
    'fecha_novedad',
    'fecha',
    'cantidad',
    'monto_unitario',
    'valor',
    'monto',
    'observacion',
  ];
  if (!permitidas.some((clave) => tiene(body, clave))) {
    errores.push('No se indicaron campos para actualizar.');
  }

  const datos = validarCamposNovedad(body, errores, {}, { parcial: true });
  return resultado(errores, datos);
}

export function validarCambiarEstadoNovedad(body = {}, actual = {}) {
  const errores = [];
  const estado = texto(body.estado);
  const estadoActual = texto(actual.estado);

  if (!ESTADOS_NOVEDAD.has(estado)) {
    errores.push('El estado indicado no es válido.');
  } else if (estado === 'APLICADA' || estadoActual === 'APLICADA') {
    errores.push('El estado APLICADA solo lo puede asignar el proceso de nómina.');
  } else if (!TRANSICIONES_NOVEDAD[estadoActual]?.includes(estado)) {
    errores.push(`No se puede cambiar una novedad de ${estadoActual} a ${estado}.`);
  }

  return resultado(errores, { estado });
}

function validarCamposHoras(body, errores, datos, { parcial }) {
  if (!parcial || tiene(body, 'contrato_id') || tiene(body, 'contratoId')) {
    const contratoId = texto(body.contrato_id ?? body.contratoId);
    if (!uuidValido(contratoId)) errores.push('Debes indicar un contrato válido.');
    else datos.contratoId = contratoId;
  }

  if (!parcial || tiene(body, 'periodo_id') || tiene(body, 'periodoId')) {
    const periodoId = texto(body.periodo_id ?? body.periodoId);
    if (!uuidValido(periodoId)) errores.push('Debes indicar un período válido.');
    else datos.periodoId = periodoId;
  }

  if (!parcial || tiene(body, 'fecha')) {
    const fecha = fechaValida(body.fecha);
    if (!fecha) errores.push('La fecha es obligatoria y debe tener formato YYYY-MM-DD.');
    else datos.fecha = fecha;
  }

  if (!parcial || tiene(body, 'tipo_hora') || tiene(body, 'tipoHora')) {
    const tipoHora = texto(body.tipo_hora ?? body.tipoHora ?? 'ORDINARIA');
    if (!TIPOS_HORA.has(tipoHora)) errores.push('tipo_hora debe ser ORDINARIA o EXTRA.');
    else datos.tipoHora = tipoHora;
  }

  if (!parcial || tiene(body, 'horas') || tiene(body, 'cantidad')) {
    const horas = numero(body.horas ?? body.cantidad, false);
    if (horas === null) errores.push('La cantidad de horas debe ser mayor a cero.');
    else datos.horas = horas;
  }

  const tipoHora = datos.tipoHora ?? texto(body.tipo_hora ?? body.tipoHora ?? 'ORDINARIA');
  const factorPorDefecto = tipoHora === 'EXTRA' ? 1.5 : 1;
  if (
    !parcial ||
    tiene(body, 'factor_recargo') ||
    tiene(body, 'factorRecargo')
  ) {
    const factorRecargo = numero(
      body.factor_recargo ?? body.factorRecargo ?? factorPorDefecto,
      false
    );
    if (factorRecargo === null) errores.push('El factor de recargo debe ser mayor a cero.');
    else datos.factorRecargo = factorRecargo;
  }

  if (tiene(body, 'descripcion')) {
    datos.descripcion = texto(body.descripcion).slice(0, 200) || null;
  }

  return datos;
}

export function validarConsultaRegistroHoras(query = {}) {
  const errores = [];
  const datos = {
    estado: texto(query.estado) || null,
    contratoId: texto(query.contratoId) || null,
    periodoId: texto(query.periodoId) || null,
  };

  if (datos.estado && !ESTADOS_HORA.has(datos.estado)) {
    errores.push('El estado indicado no es válido.');
  }
  if (datos.contratoId && !uuidValido(datos.contratoId)) {
    errores.push('contratoId debe ser un identificador válido.');
  }
  if (datos.periodoId && !uuidValido(datos.periodoId)) {
    errores.push('periodoId debe ser un identificador válido.');
  }

  return resultado(errores, datos);
}

export function validarCrearRegistroHoras(body = {}) {
  const errores = [];
  const datos = validarCamposHoras(body, errores, {}, { parcial: false });

  const estado = texto(body.estado ?? 'PENDIENTE');
  if (estado !== 'PENDIENTE') {
    errores.push('Un registro de horas nuevo solo puede crearse como PENDIENTE.');
  }
  datos.estado = 'PENDIENTE';

  return resultado(errores, datos);
}

export function validarActualizarRegistroHoras(body = {}, actual = {}) {
  const errores = [];

  if (!['PENDIENTE', 'RECHAZADO'].includes(texto(actual.estado))) {
    errores.push('Solo se pueden editar registros pendientes o rechazados.');
  }

  if (tiene(body, 'estado') && texto(body.estado) !== texto(actual.estado)) {
    errores.push('El estado se cambia con la ruta /horas/:id/estado.');
  }

  const permitidas = [
    'fecha',
    'tipo_hora',
    'tipoHora',
    'horas',
    'cantidad',
    'factor_recargo',
    'factorRecargo',
    'descripcion',
  ];
  if (!permitidas.some((clave) => tiene(body, clave))) {
    errores.push('No se indicaron campos para actualizar.');
  }

  const datos = validarCamposHoras(body, errores, {}, { parcial: true });
  return resultado(errores, datos);
}

export function validarCambiarEstadoRegistroHoras(body = {}, actual = {}) {
  const errores = [];
  const estado = texto(body.estado);
  const estadoActual = texto(actual.estado);

  if (!ESTADOS_HORA.has(estado)) {
    errores.push('El estado indicado no es válido.');
  } else if (estado === 'PROCESADO' || estadoActual === 'PROCESADO') {
    errores.push('El estado PROCESADO solo lo puede asignar el proceso de nómina.');
  } else if (!TRANSICIONES_HORA[estadoActual]?.includes(estado)) {
    errores.push(`No se puede cambiar un registro de ${estadoActual} a ${estado}.`);
  }

  return resultado(errores, { estado });
}
