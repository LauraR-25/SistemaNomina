function texto(valor) {
  return String(valor ?? '').trim();
}

function numero(valor, predeterminado = null) {
  if (valor === '' || valor === null || valor === undefined) return predeterminado;
  const resultado = Number(valor);
  return Number.isFinite(resultado) ? resultado : predeterminado;
}

export function crearEstadoParametro(initialData = {}) {
  return {
    tipo_aporte_id: initialData.tipo_aporte_id ?? '',
    vigente_desde: initialData.vigente_desde || new Date().toISOString().slice(0, 10),
    vigente_hasta: initialData.vigente_hasta || '',
    porcentaje_empleado: initialData.porcentaje_empleado ?? 0,
    porcentaje_patronal: initialData.porcentaje_patronal ?? 0,
    tope_salario_base: initialData.tope_salario_base ?? '',
    activo: initialData.activo ?? true,
  };
}

export function prepararPayloadParametro(estado) {
  return {
    tipo_aporte_id: numero(estado.tipo_aporte_id),
    vigente_desde: estado.vigente_desde || null,
    vigente_hasta: texto(estado.vigente_hasta) || null,
    porcentaje_empleado: numero(estado.porcentaje_empleado, 0),
    porcentaje_patronal: numero(estado.porcentaje_patronal, 0),
    tope_salario_base: texto(estado.tope_salario_base) === ''
      ? null
      : numero(estado.tope_salario_base),
    activo: Boolean(estado.activo),
  };
}

export default { crearEstadoParametro, prepararPayloadParametro };
