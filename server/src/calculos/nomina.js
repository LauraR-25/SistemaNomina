const FACTORES_FRECUENCIA = Object.freeze({
  MENSUAL: 1,
  QUINCENAL: 1 / 2,
  SEMANAL: 12 / 52,
});

const TIPOS_PAGO = new Set(['SALARIO_FIJO', 'POR_HORA']);
const FRECUENCIAS_PAGO = new Set(['MENSUAL', 'QUINCENAL', 'SEMANAL']);
const TIPOS_CONCEPTO = new Set(['ASIGNACION', 'DEDUCCION', 'APORTE_PATRONAL']);

function numero(valor, predeterminado = 0) {
  const resultado = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(resultado) ? resultado : predeterminado;
}

function redondear(valor, decimales = 2) {
  const factor = 10 ** decimales;
  return Math.round((numero(valor) + Number.EPSILON) * factor) / factor;
}

function normalizarTipoPago(valor) {
  const tipo = String(valor ?? '').trim().toUpperCase();
  if (!TIPOS_PAGO.has(tipo)) {
    throw new Error('tipoPago debe ser SALARIO_FIJO o POR_HORA.');
  }
  return tipo;
}

function normalizarFrecuenciaPago(valor) {
  const frecuencia = String(valor ?? '').trim().toUpperCase();
  if (!FRECUENCIAS_PAGO.has(frecuencia)) {
    throw new Error('frecuenciaPago debe ser MENSUAL, QUINCENAL o SEMANAL.');
  }
  return frecuencia;
}

function valorHoraExacto(datos = {}) {
  const tipo = normalizarTipoPago(datos.tipoPago);
  const monto = numero(datos.monto);
  return tipo === 'POR_HORA' ? monto : monto / 30 / 8;
}

export function calcularValorHora(datos = {}) {
  return redondear(valorHoraExacto(datos));
}

export function calcularSalarioPeriodo(datos = {}) {
  const tipo = normalizarTipoPago(datos.tipoPago);
  const monto = numero(datos.monto);

  if (tipo === 'POR_HORA') {
    return redondear(monto * numero(datos.horasOrdinarias));
  }

  const frecuencia = normalizarFrecuenciaPago(datos.frecuenciaPago);
  return redondear(monto * FACTORES_FRECUENCIA[frecuencia]);
}

export function calcularHoras(datos = {}) {
  const horasOrdinarias = numero(datos.horasOrdinarias);
  const horasExtras = numero(datos.horasExtras);
  const factorExtra = numero(datos.factorExtra, 1.5);

  if (horasOrdinarias < 0 || horasExtras < 0) {
    throw new Error('Las horas no pueden ser negativas.');
  }
  if (factorExtra <= 0) {
    throw new Error('El factor de horas extras debe ser mayor que cero.');
  }

  const valorExacto = valorHoraExacto(datos);
  const ordinarias = calcularSalarioPeriodo(datos);
  const extras = redondear(valorExacto * factorExtra * horasExtras);

  return {
    horasOrdinarias,
    horasExtras,
    factorExtra,
    valorHora: redondear(valorExacto),
    ordinarias,
    extras,
    total: redondear(ordinarias + extras),
  };
}

export function calcularAportesLey(datos = {}) {
  const base = numero(datos.base);
  const parametros = Array.isArray(datos.parametros) ? datos.parametros : [];
  const detalles = [];
  let totalEmpleado = 0;
  let totalPatronal = 0;

  for (const parametro of parametros) {
    if (!parametro || parametro.activo === false) continue;

    const porcentajeEmpleado = numero(
      parametro.porcentajeEmpleado ?? parametro.porcentaje_empleado
    );
    const porcentajePatronal = numero(
      parametro.porcentajePatronal ?? parametro.porcentaje_patronal
    );
    const topeBruto = parametro.topeSalarioBase ?? parametro.tope_salario_base;
    const tieneTope = topeBruto !== null && topeBruto !== undefined && topeBruto !== '';
    const tope = tieneTope ? numero(topeBruto) : null;

    if (porcentajeEmpleado < 0 || porcentajePatronal < 0) {
      throw new Error('Los porcentajes de aporte no pueden ser negativos.');
    }
    if (tope !== null && tope < 0) {
      throw new Error('El tope salarial no puede ser negativo.');
    }

    const baseAplicable = Math.max(0, tope === null ? base : Math.min(base, tope));
    const montoEmpleado = redondear((baseAplicable * porcentajeEmpleado) / 100);
    const montoPatronal = redondear((baseAplicable * porcentajePatronal) / 100);

    totalEmpleado += montoEmpleado;
    totalPatronal += montoPatronal;
    detalles.push({
      codigo: parametro.codigo ?? null,
      baseAplicable: redondear(baseAplicable),
      porcentajeEmpleado,
      porcentajePatronal,
      montoEmpleado,
      montoPatronal,
      topeSalarioBase: tope === null ? null : redondear(tope),
    });
  }

  return {
    base: redondear(base),
    totalEmpleado: redondear(totalEmpleado),
    totalPatronal: redondear(totalPatronal),
    detalles,
  };
}

export function calcularNetoPagar(lineas = []) {
  const lista = Array.isArray(lineas) ? lineas : [];
  let asignaciones = 0;
  let deducciones = 0;
  let aportesPatronales = 0;

  for (const linea of lista) {
    if (!linea) continue;

    const monto = numero(linea.monto ?? linea.valor);
    const tipo = String(
      linea.tipoConcepto ?? linea.tipo_concepto ?? ''
    )
      .trim()
      .toUpperCase();
    const naturaleza = String(linea.naturaleza ?? '')
      .trim()
      .toUpperCase();

    if (TIPOS_CONCEPTO.has(tipo)) {
      if (tipo === 'ASIGNACION') asignaciones += monto;
      if (tipo === 'DEDUCCION') deducciones += monto;
      if (tipo === 'APORTE_PATRONAL') aportesPatronales += monto;
      continue;
    }

    if (naturaleza === 'CREDITO') asignaciones += monto;
    if (naturaleza === 'DEBITO') deducciones += monto;
  }

  return {
    asignaciones: redondear(asignaciones),
    deducciones: redondear(deducciones),
    aportesPatronales: redondear(aportesPatronales),
    neto: redondear(asignaciones - deducciones),
  };
}

export default {
  calcularValorHora,
  calcularSalarioPeriodo,
  calcularHoras,
  calcularAportesLey,
  calcularNetoPagar,
};
