import { obtenerMenuParaSesion } from '../../config/navigation.config.js';
import { obtenerRolPrincipal } from '../../config/permisos.config.js';
import { formatNumero } from '../../utils/formatters.js';

export const SIN_DATOS = 'Sin datos';

function fechaClave(valor) {
  if (!valor) return null;
  if (typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}/.test(valor)) {
    return valor.slice(0, 10);
  }
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return null;
  return [
    fecha.getFullYear(),
    String(fecha.getMonth() + 1).padStart(2, '0'),
    String(fecha.getDate()).padStart(2, '0'),
  ].join('-');
}

export function periodoActualDashboard(periodos = [], hoy = new Date()) {
  const lista = Array.isArray(periodos) ? periodos : [];
  const hoyClave = fechaClave(hoy);
  const periodoEnCurso = lista.find((periodo) => {
    const inicio = fechaClave(periodo.fecha_inicio);
    const fin = fechaClave(periodo.fecha_fin);
    return inicio && fin && inicio <= hoyClave && fin >= hoyClave;
  });

  return (
    periodoEnCurso ??
    lista.find((periodo) => !['ANULADO', 'PAGADO', 'PROCESADO'].includes(periodo.estado)) ??
    lista[0] ??
    null
  );
}

export function contarContratosPorVencer(contratos = [], hoy = new Date(), dias = 30) {
  const limite = new Date(hoy);
  limite.setDate(limite.getDate() + dias);
  const hoyClave = fechaClave(hoy);
  const limiteClave = fechaClave(limite);

  return (Array.isArray(contratos) ? contratos : []).filter((contrato) => {
    if (contrato.estado !== 'VIGENTE') return false;
    const fin = fechaClave(contrato.fecha_fin);
    return fin && fin >= hoyClave && fin <= limiteClave;
  }).length;
}

export function reciboMasReciente(recibos = []) {
  return [...(Array.isArray(recibos) ? recibos : [])].sort((a, b) => {
    const fechaA = fechaClave(a.fecha_pago ?? a.created_at ?? a.periodo?.fecha_fin);
    const fechaB = fechaClave(b.fecha_pago ?? b.created_at ?? b.periodo?.fecha_fin);
    return (fechaB ?? '').localeCompare(fechaA ?? '');
  })[0] ?? null;
}

export function proximaCuotaDashboard(cuotas = []) {
  return (Array.isArray(cuotas) ? cuotas : [])
    .filter((cuota) => cuota.estado === 'PENDIENTE')
    .sort((a, b) => {
      const fechaA = fechaClave(a.fecha_vencimiento);
      const fechaB = fechaClave(b.fecha_vencimiento);
      return (fechaA ?? '9999-12-31').localeCompare(fechaB ?? '9999-12-31');
    })[0] ?? null;
}

export function rolPrincipal(sesion) {
  return obtenerRolPrincipal(sesion);
}

export function contarPersonasActivas(personas = []) {
  return (Array.isArray(personas) ? personas : [])
    .filter((persona) => persona.estado === 'ACTIVO').length;
}

export function contarNovedadesPendientes(novedades = []) {
  return (Array.isArray(novedades) ? novedades : [])
    .filter((novedad) => novedad.estado === 'PENDIENTE').length;
}

const ETIQUETAS_ESTADO = {
  ACTIVO: 'Activo',
  INACTIVO: 'Inactivo',
  SOLICITADO: 'Solicitado',
  PAGADO: 'Pagado',
  ANULADO: 'Anulado',
  APROBADO: 'Aprobado',
  RECHAZADO: 'Rechazado',
  APLICADO: 'Aplicado',
  PENDIENTE: 'Pendiente',
  DESCONTADO: 'Descontado',
};

export function obtenerNombreUsuario(sesion) {
  const usuario = sesion?.usuario;

  return usuario?.nombreCompleto || usuario?.username || 'usuario';
}

export function obtenerNombreEmpresa(sesion) {
  const empresa = sesion?.empresa;

  return empresa?.nombreComercial || empresa?.razonSocial || '';
}

export function crearValorIndicador(registros) {
  if (!Array.isArray(registros) || registros.length === 0) {
    return SIN_DATOS;
  }

  return formatNumero(registros.length);
}

export function crearIndicadores({
  personas = [],
  periodos = [],
  prestamos = [],
  bancos = [],
  cargando = {},
}) {
  return [
    {
      id: 'personas',
      titulo: 'Personas registradas',
      icono: 'users',
      valor: crearValorIndicador(personas),
      loading: Boolean(cargando.personas),
    },
    {
      id: 'periodos',
      titulo: 'Períodos de nómina',
      icono: 'calendar',
      valor: crearValorIndicador(periodos),
      loading: Boolean(cargando.periodos),
    },
    {
      id: 'prestamos',
      titulo: 'Préstamos',
      icono: 'wallet',
      valor: crearValorIndicador(prestamos),
      loading: Boolean(cargando.prestamos),
    },
    {
      id: 'bancos',
      titulo: 'Bancos disponibles',
      icono: 'bank',
      valor: crearValorIndicador(bancos),
      loading: Boolean(cargando.catalogos),
    },
  ];
}

export function agruparPorEstado(registros) {
  if (!Array.isArray(registros) || registros.length === 0) return [];

  const conteos = new Map();

  registros.forEach((registro) => {
    const estado = String(registro?.estado ?? '').trim();

    if (!estado) return;

    conteos.set(estado, (conteos.get(estado) ?? 0) + 1);
  });

  return [...conteos.entries()]
    .map(([estado, valor]) => ({
      etiqueta: ETIQUETAS_ESTADO[estado] ?? estado,
      valor,
    }))
    .sort(
      (a, b) =>
        b.valor - a.valor || a.etiqueta.localeCompare(b.etiqueta, 'es')
    );
}

export function obtenerAccesosRapidos(sesion) {
  const menu = obtenerMenuParaSesion(sesion);
  const modulos = Array.isArray(menu)
    ? menu.flatMap((entrada) =>
        Array.isArray(entrada?.modulos) ? entrada.modulos : [entrada]
      )
    : [];
  const entradas = modulos.flatMap((modulo) =>
    Array.isArray(modulo?.subitems) && modulo.subitems.length > 0
      ? modulo.subitems.map((subitem) => ({
          ...subitem,
          id: `${modulo.id}-${subitem.id}`,
          ruta: `${modulo.ruta}/${subitem.id}`,
          subsistema: modulo.subsistema,
          descripcion: subitem.descripcion || modulo.descripcion || modulo.subsistema,
        }))
      : [modulo]
  );

  return entradas
    .filter((entrada) => entrada?.ruta && entrada.id !== 'inicio')
    .map((entrada) => ({
      id: entrada.id,
      etiqueta: entrada.etiqueta,
      ruta: entrada.ruta,
      icono: entrada.icono || 'dashboard',
      descripcion: entrada.descripcion || entrada.subsistema || '',
      orden: entrada.orden ?? 0,
    }));
}

export default {
  SIN_DATOS,
  periodoActualDashboard,
  contarContratosPorVencer,
  reciboMasReciente,
  proximaCuotaDashboard,
  rolPrincipal,
  contarPersonasActivas,
  contarNovedadesPendientes,
  obtenerNombreUsuario,
  obtenerNombreEmpresa,
  crearValorIndicador,
  crearIndicadores,
  agruparPorEstado,
  obtenerAccesosRapidos,
};
