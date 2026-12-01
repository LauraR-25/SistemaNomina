function idTexto(id) {
  return String(id ?? '');
}

export function agruparMetodos(metodos) {
  const grupos = {};

  (Array.isArray(metodos) ? metodos : []).forEach((metodo) => {
    if (!metodo) return;
    const subsistema = metodo.subsistema || 'Sin subsistema';
    const clase = metodo.clase || 'Sin clase';

    if (!grupos[subsistema]) grupos[subsistema] = {};
    if (!grupos[subsistema][clase]) grupos[subsistema][clase] = [];
    grupos[subsistema][clase].push(metodo);
  });

  return grupos;
}

export function alternarSeleccionMetodo(seleccionados, id) {
  const valores = (seleccionados ?? []).map(idTexto);
  const destino = idTexto(id);

  return valores.includes(destino)
    ? valores.filter((valor) => valor !== destino)
    : [...valores, destino];
}

export function alternarSeleccionGrupoMetodos(seleccionados, ids, marcado) {
  const valores = new Set((seleccionados ?? []).map(idTexto));

  ids.map(idTexto).forEach((id) => {
    if (marcado) valores.add(id);
    else valores.delete(id);
  });

  return [...valores];
}

export function contarMetodosSeleccionados(metodos, seleccionados) {
  const disponibles = new Set((Array.isArray(metodos) ? metodos : []).map((metodo) => idTexto(metodo?.id)));
  return (seleccionados ?? []).filter((id) => disponibles.has(idTexto(id))).length;
}

export default {
  agruparMetodos,
  alternarSeleccionMetodo,
  alternarSeleccionGrupoMetodos,
  contarMetodosSeleccionados,
};
