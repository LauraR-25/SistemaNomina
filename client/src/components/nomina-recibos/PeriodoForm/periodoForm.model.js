export function crearEstadoPeriodo(initialData = {}) {
  return {
    descripcion: initialData.descripcion || '',
    frecuencia: initialData.frecuencia || 'QUINCENAL',
    fecha_inicio: initialData.fecha_inicio || '',
    fecha_fin: initialData.fecha_fin || '',
    fecha_pago: initialData.fecha_pago || '',
  };
}

export function prepararPayloadPeriodo(estado) {
  return {
    descripcion: String(estado.descripcion || '').trim(),
    frecuencia: estado.frecuencia,
    fecha_inicio: estado.fecha_inicio,
    fecha_fin: estado.fecha_fin,
    fecha_pago: estado.fecha_pago || null,
  };
}

export default { crearEstadoPeriodo, prepararPayloadPeriodo };
