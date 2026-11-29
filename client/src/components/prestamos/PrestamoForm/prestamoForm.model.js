function texto(valor) {
  return String(valor ?? '').trim();
}

function numero(valor, predeterminado = 0) {
  if (valor === '' || valor === null || valor === undefined) return predeterminado;
  const resultado = Number(valor);
  return Number.isFinite(resultado) ? resultado : predeterminado;
}

export const MODALIDADES_DESCUENTO = [
  { value: 'CUOTA_FIJA', label: 'Cuota fija' },
];

export function calcularCuota(monto, cuotas) {
  return Math.round((monto / cuotas) * 100) / 100;
}

export function crearEstadoPrestamo(initialData = {}) {
  const monto =
    initialData.monto_aprobado ?? initialData.monto_total ?? initialData.monto ?? '';
  const cuotas = initialData.nro_cuotas ?? initialData.cuotas ?? 1;

  return {
    contrato_id: initialData.contrato_id || '',
    concepto_id: initialData.concepto_id || '',
    monto_aprobado: monto,
    monto_total: monto,
    cuotas,
    nro_cuotas: cuotas,
    modalidad_descuento: 'CUOTA_FIJA',
    valor_cuota: initialData.valor_cuota ?? '',
    fecha_aprobacion: initialData.fecha_aprobacion ?? '',
    fecha_inicio_descuento: initialData.fecha_inicio_descuento || '',
    estado: initialData.estado || 'SOLICITADO',
    observacion: initialData.observacion || '',
  };
}

export function prepararPayloadPrestamo(estado) {
  const monto = numero(estado.monto_aprobado ?? estado.monto_total ?? estado.monto, 0);
  const cuotas = Math.max(1, Math.round(numero(estado.nro_cuotas ?? estado.cuotas, 1)));

  return {
    contrato_id: estado.contrato_id || null,
    concepto_id: estado.concepto_id || null,
    monto_aprobado: monto,
    nro_cuotas: cuotas,
    modalidad_descuento: 'CUOTA_FIJA',
    valor_cuota: calcularCuota(monto, cuotas),
    fecha_aprobacion: estado.fecha_aprobacion || null,
    fecha_inicio_descuento: estado.fecha_inicio_descuento || null,
    estado: 'SOLICITADO',
    observacion: texto(estado.observacion).slice(0, 250),
  };
}

export default {
  crearEstadoPrestamo,
  prepararPayloadPrestamo,
  MODALIDADES_DESCUENTO,
  calcularCuota,
};
