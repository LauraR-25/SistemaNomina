export const ROLES = {
  SUPERUSUARIO: 'ADMIN',
  RRHH: 'RRHH',
  CONTADOR: 'CONTADOR',
  USUARIO: 'USUARIO',
  PUBLICO: 'PUBLICO',
};

const CONFIGURACION = 'Configuración';
const RECURSOS_HUMANOS = 'Recursos Humanos';
const NOMINA = 'Nómina';
const SEGURIDAD = 'Seguridad';

export const METODOS_ACCION = {
  'catalogos-empresas': {
    crear: [CONFIGURACION, 'Empresa', 'postEmpresa'],
    editar: [CONFIGURACION, 'Empresa', 'patchEmpresa'],
    eliminar: [CONFIGURACION, 'Empresa', 'deleteEmpresa'],
  },
  'catalogos-bancos': {
    ver: [CONFIGURACION, 'Banco', 'getBancos'],
  },
  'catalogos-cuentas-bancarias': {
    crear: [CONFIGURACION, 'CuentaBancaria', 'postCuentaBancaria'],
    editar: [CONFIGURACION, 'CuentaBancaria', 'patchCuentaBancaria'],
    eliminar: [CONFIGURACION, 'CuentaBancaria', 'deleteCuentaBancaria'],
  },
  'rrhh-personas': {
    crear: [RECURSOS_HUMANOS, 'Persona', 'postPersona'],
    editar: [RECURSOS_HUMANOS, 'Persona', 'patchPersona'],
    eliminar: [RECURSOS_HUMANOS, 'Persona', 'deletePersona'],
  },
  'rrhh-cargos': {
    crear: [RECURSOS_HUMANOS, 'Cargo', 'postCargo'],
    editar: [RECURSOS_HUMANOS, 'Cargo', 'patchCargo'],
    eliminar: [RECURSOS_HUMANOS, 'Cargo', 'deleteCargo'],
  },
  'rrhh-contratos': {
    crear: [RECURSOS_HUMANOS, 'Contrato', 'postContrato'],
    editar: [RECURSOS_HUMANOS, 'Contrato', 'patchContrato'],
    finalizar: [RECURSOS_HUMANOS, 'Contrato', 'patchEstadoContrato'],
    salario: [RECURSOS_HUMANOS, 'ContratoSalario', 'postCambioSalario'],
    asignar: [RECURSOS_HUMANOS, 'ConceptoPersona', 'postAsignacion'],
    editarAsignacion: [RECURSOS_HUMANOS, 'ConceptoPersona', 'patchAsignacion'],
    terminarAsignacion: [RECURSOS_HUMANOS, 'ConceptoPersona', 'patchTerminarAsignacion'],
  },
  'conceptos-conceptos': {
    crear: [RECURSOS_HUMANOS, 'Concepto', 'postConcepto'],
    editar: [RECURSOS_HUMANOS, 'Concepto', 'patchConcepto'],
    desactivar: [RECURSOS_HUMANOS, 'Concepto', 'patchDesactivarConcepto'],
    eliminar: [RECURSOS_HUMANOS, 'Concepto', 'deleteConcepto'],
  },
  'conceptos-novedades': {
    crear: [RECURSOS_HUMANOS, 'Novedad', 'postNovedad'],
    editar: [RECURSOS_HUMANOS, 'Novedad', 'patchNovedad'],
    eliminar: [RECURSOS_HUMANOS, 'Novedad', 'deleteNovedad'],
    aprobar: [RECURSOS_HUMANOS, 'Novedad', 'patchEstadoNovedad'],
  },
  'conceptos-horas': {
    crear: [RECURSOS_HUMANOS, 'RegistroHoras', 'postRegistroHoras'],
    editar: [RECURSOS_HUMANOS, 'RegistroHoras', 'patchRegistroHoras'],
    eliminar: [RECURSOS_HUMANOS, 'RegistroHoras', 'deleteRegistroHoras'],
    aprobar: [RECURSOS_HUMANOS, 'RegistroHoras', 'patchEstadoRegistroHoras'],
  },
  'conceptos-aportes-ley': {
    crearAfiliacion: [RECURSOS_HUMANOS, 'AfiliacionLey', 'postAfiliacion'],
    editarAfiliacion: [RECURSOS_HUMANOS, 'AfiliacionLey', 'patchAfiliacion'],
    eliminarAfiliacion: [RECURSOS_HUMANOS, 'AfiliacionLey', 'deleteAfiliacion'],
    crearParametro: [RECURSOS_HUMANOS, 'ParametroAporteLey', 'postParametroAporte'],
    editarParametro: [RECURSOS_HUMANOS, 'ParametroAporteLey', 'patchParametroAporte'],
  },
  'nomina-periodos': {
    crear: [NOMINA, 'PeriodoNomina', 'postPeriodoNomina'],
    editar: [NOMINA, 'PeriodoNomina', 'patchPeriodoNomina'],
    anular: [NOMINA, 'PeriodoNomina', 'deletePeriodoNomina'],
    cambiarEstado: [NOMINA, 'PeriodoNomina', 'patchEstadoPeriodoNomina'],
  },
  'nomina-prenomina': {
    calcular: [NOMINA, 'Prenomina', 'postCalcularPrenomina'],
    recalcular: [NOMINA, 'Prenomina', 'postRecalcularPrenomina'],
    aprobar: [NOMINA, 'Prenomina', 'patchAprobarPrenomina'],
    eliminar: [NOMINA, 'Prenomina', 'deleteDescartarPrenomina'],
    procesar: [NOMINA, 'Prenomina', 'postProcesarNomina'],
  },
  'nomina-recibos': {
    ver: [NOMINA, 'ReciboPago', 'getRecibo'],
    pagar: [NOMINA, 'ReciboPago', 'patchPagarRecibo'],
  },
  'prestamos-prestamos': {
    crear: [NOMINA, 'Prestamo', 'postPrestamo'],
    editar: [NOMINA, 'Prestamo', 'patchPrestamo'],
    eliminar: [NOMINA, 'Prestamo', 'patchPrestamo'],
    aprobar: [NOMINA, 'Prestamo', 'patchAprobarPrestamo'],
  },
  'prestamos-cuotas': {
    editar: [NOMINA, 'CuotaPrestamo', 'patchCuota'],
    descontar: [NOMINA, 'CuotaPrestamo', 'patchCuota'],
    condonar: [NOMINA, 'CuotaPrestamo', 'patchCuota'],
  },
  'seguridad-usuarios': {
    crear: [SEGURIDAD, 'Usuario', 'postUsuario'],
    editar: [SEGURIDAD, 'Usuario', 'patchUsuario'],
    cambiarEstado: [SEGURIDAD, 'Usuario', 'patchEstadoUsuario'],
    restablecerClave: [SEGURIDAD, 'Usuario', 'postRestablecerClave'],
    bloquear: [SEGURIDAD, 'Usuario', 'postBloqueoUsuario'],
  },
  'seguridad-solicitudes-cuenta': {
    aprobar: [SEGURIDAD, 'SolicitudCuenta', 'patchAprobarSolicitudCuenta'],
    rechazar: [SEGURIDAD, 'SolicitudCuenta', 'patchRechazarSolicitudCuenta'],
  },
  'seguridad-perfiles': {
    crear: [SEGURIDAD, 'Perfil', 'postPerfil'],
    editar: [SEGURIDAD, 'Perfil', 'patchPerfil'],
    eliminar: [SEGURIDAD, 'Perfil', 'deletePerfil'],
    cambiarEstado: [SEGURIDAD, 'Perfil', 'patchPerfil'],
  },
  'seguridad-permisos': {
    guardar: [SEGURIDAD, 'Permiso', 'putPermisosPerfil'],
  },
};

export function obtenerPerfiles(sesion) {
  if (!Array.isArray(sesion?.perfiles)) return [];
  return sesion.perfiles
    .map((perfil) => perfil?.nombre_perfil ?? perfil?.nombre)
    .filter(Boolean);
}

export function esRol(sesion, ...roles) {
  const perfiles = obtenerPerfiles(sesion);
  return roles.some((rol) => perfiles.includes(rol));
}

export function obtenerRolPrincipal(sesion) {
  const orden = [
    ROLES.SUPERUSUARIO,
    ROLES.CONTADOR,
    ROLES.RRHH,
    ROLES.USUARIO,
  ];

  return orden.find((rol) => esRol(sesion, rol)) ?? null;
}

export function accionesParaPagina(pagina, tieneMetodo) {
  const definiciones = METODOS_ACCION[pagina] ?? {};
  const acciones = {};

  Object.entries(definiciones).forEach(([accion, permiso]) => {
    acciones[accion] = Boolean(tieneMetodo(...permiso));
  });

  return acciones;
}

export default {
  ROLES,
  METODOS_ACCION,
  obtenerPerfiles,
  esRol,
  obtenerRolPrincipal,
  accionesParaPagina,
};
