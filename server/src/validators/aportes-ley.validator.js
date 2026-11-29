const ESTADOS_AFILIACION = new Set(['ACTIVO', 'SUSPENDIDO', 'BAJA']);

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

function enteroPositivo(valor) {
  if (valor === '' || valor === null || valor === undefined) return null;
  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero <= 0) return null;
  return numero;
}

function decimalNoNegativo(valor, predeterminado) {
  if (valor === '' || valor === null || valor === undefined) return predeterminado;
  const numero = Number(valor);
  if (!Number.isFinite(numero) || numero < 0) return null;
  return numero;
}

function fechaValida(valor) {
  const fechaTexto = texto(valor);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaTexto)) return null;
  const fecha = new Date(`${fechaTexto}T00:00:00Z`);
  if (Number.isNaN(fecha.getTime())) return null;
  return fecha.toISOString().slice(0, 10) === fechaTexto ? fechaTexto : null;
}

function resultado(errores, datos) {
  return { valido: errores.length === 0, errores, datos };
}

function validarVigencia(body, errores, datos, parcial) {
  if (!parcial || tiene(body, 'vigente_desde')) {
    const vigenteDesde = fechaValida(body.vigente_desde);
    if (!vigenteDesde) errores.push('vigente_desde es obligatorio y debe tener formato YYYY-MM-DD.');
    else datos.vigenteDesde = vigenteDesde;
  }

  if (tiene(body, 'vigente_hasta')) {
    const textoHasta = texto(body.vigente_hasta);
    if (!textoHasta) {
      datos.vigenteHasta = null;
    } else {
      const vigenteHasta = fechaValida(textoHasta);
      if (!vigenteHasta) errores.push('vigente_hasta debe tener formato YYYY-MM-DD.');
      else if (datos.vigenteDesde && vigenteHasta < datos.vigenteDesde) {
        errores.push('vigente_hasta no puede ser anterior a vigente_desde.');
      } else datos.vigenteHasta = vigenteHasta;
    }
  }
}

function validarPorcentajes(body, errores, datos, parcial) {
  if (!parcial || tiene(body, 'porcentaje_empleado')) {
    const porcentajeEmpleado = decimalNoNegativo(body.porcentaje_empleado ?? 0, 0);
    if (porcentajeEmpleado === null) errores.push('porcentaje_empleado no puede ser negativo.');
    else datos.porcentajeEmpleado = porcentajeEmpleado;
  }

  if (!parcial || tiene(body, 'porcentaje_patronal')) {
    const porcentajePatronal = decimalNoNegativo(body.porcentaje_patronal ?? 0, 0);
    if (porcentajePatronal === null) errores.push('porcentaje_patronal no puede ser negativo.');
    else datos.porcentajePatronal = porcentajePatronal;
  }

  if (tiene(body, 'tope_salario_base')) {
    if (texto(body.tope_salario_base) === '') {
      datos.topeSalarioBase = null;
    } else {
      const tope = decimalNoNegativo(body.tope_salario_base, null);
      if (tope === null) errores.push('tope_salario_base no puede ser negativo.');
      else datos.topeSalarioBase = tope;
    }
  }

  if (tiene(body, 'activo')) {
    datos.activo = Boolean(body.activo);
  } else if (!parcial) {
    datos.activo = true;
  }
}

export function validarCrearParametro(body = {}) {
  const errores = [];
  const datos = {};
  const tipoAporteId = enteroPositivo(body.tipo_aporte_id ?? body.tipoAporteId);
  if (tipoAporteId === null) errores.push('Debes indicar un tipo de aporte válido.');
  else datos.tipoAporteId = tipoAporteId;

  validarVigencia(body, errores, datos, false);
  validarPorcentajes(body, errores, datos, false);
  return resultado(errores, datos);
}

export function validarActualizarParametro(body = {}) {
  const errores = [];
  const datos = {};
  const permitidas = [
    'vigente_desde',
    'vigente_hasta',
    'porcentaje_empleado',
    'porcentaje_patronal',
    'tope_salario_base',
    'activo',
  ];
  if (!permitidas.some((clave) => tiene(body, clave))) {
    errores.push('No se indicaron campos para actualizar.');
  }

  if (tiene(body, 'tipo_aporte_id') || tiene(body, 'tipoAporteId')) {
    errores.push('El tipo de aporte no se puede cambiar.');
  }

  validarVigencia(body, errores, datos, true);
  validarPorcentajes(body, errores, datos, true);
  return resultado(errores, datos);
}

export function validarConsultaAfiliaciones(query = {}) {
  const errores = [];
  const datos = {
    estado: texto(query.estado) || null,
    contratoId: texto(query.contratoId) || null,
    tipoAporteId: query.tipoAporteId ? enteroPositivo(query.tipoAporteId) : null,
  };

  if (datos.estado && !ESTADOS_AFILIACION.has(datos.estado)) {
    errores.push('El estado indicado no es válido.');
  }
  if (datos.contratoId && !uuidValido(datos.contratoId)) {
    errores.push('contratoId debe ser un identificador válido.');
  }
  if (query.tipoAporteId && datos.tipoAporteId === null) {
    errores.push('tipoAporteId debe ser un número entero positivo.');
  }

  return resultado(errores, datos);
}

function validarCamposAfiliacion(body, errores, datos, { parcial, actual = {} }) {
  if (!parcial || tiene(body, 'contrato_id') || tiene(body, 'contratoId')) {
    const contratoId = texto(body.contrato_id ?? body.contratoId);
    if (!uuidValido(contratoId)) errores.push('Debes indicar un contrato válido.');
    else datos.contratoId = contratoId;
  }

  if (!parcial || tiene(body, 'tipo_aporte_id') || tiene(body, 'tipoAporteId')) {
    const tipoAporteId = enteroPositivo(body.tipo_aporte_id ?? body.tipoAporteId);
    if (tipoAporteId === null) errores.push('Debes indicar un tipo de aporte válido.');
    else datos.tipoAporteId = tipoAporteId;
  }

  if (tiene(body, 'nro_afiliacion')) {
    datos.nroAfiliacion = texto(body.nro_afiliacion).slice(0, 50) || null;
  }

  if (!parcial || tiene(body, 'fecha_afiliacion')) {
    const fechaAfiliacion = fechaValida(body.fecha_afiliacion);
    if (!fechaAfiliacion) errores.push('fecha_afiliacion es obligatoria y debe tener formato YYYY-MM-DD.');
    else datos.fechaAfiliacion = fechaAfiliacion;
  }

  if (tiene(body, 'fecha_baja') && texto(body.fecha_baja) !== '') {
    const fechaBaja = fechaValida(body.fecha_baja);
    if (!fechaBaja) errores.push('fecha_baja debe tener formato YYYY-MM-DD.');
    else if (datos.fechaAfiliacion && fechaBaja < datos.fechaAfiliacion) {
      errores.push('fecha_baja no puede ser anterior a fecha_afiliacion.');
    } else datos.fechaBaja = fechaBaja;
  } else if (tiene(body, 'fecha_baja')) {
    datos.fechaBaja = null;
  }

  const estado = texto(body.estado ?? actual.estado ?? 'ACTIVO');
  if (!ESTADOS_AFILIACION.has(estado)) errores.push('El estado indicado no es válido.');
  else datos.estado = estado;

  if (estado === 'BAJA' && !datos.fechaBaja && !actual.fecha_baja) {
    datos.fechaBaja = new Date().toISOString().slice(0, 10);
  }

  return datos;
}

export function validarCrearAfiliacion(body = {}) {
  const errores = [];
  const datos = validarCamposAfiliacion(body, errores, {}, { parcial: false });
  return resultado(errores, datos);
}

export function validarActualizarAfiliacion(body = {}, actual = {}) {
  const errores = [];
  const permitidas = [
    'nro_afiliacion',
    'fecha_afiliacion',
    'fecha_baja',
    'estado',
    'tipo_aporte_id',
    'tipoAporteId',
  ];
  if (!permitidas.some((clave) => tiene(body, clave))) {
    errores.push('No se indicaron campos para actualizar.');
  }

  const datos = validarCamposAfiliacion(body, errores, actual, {
    parcial: true,
    actual,
  });
  return resultado(errores, datos);
}
