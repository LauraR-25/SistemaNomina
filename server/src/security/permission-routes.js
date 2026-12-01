const SUPER = ['ADMIN'];
const ADMIN_RRHH = ['ADMIN', 'RRHH'];
const ADMIN_RRHH_CONTADOR = ['ADMIN', 'RRHH', 'CONTADOR'];
const ADMIN_CONTADOR = ['ADMIN', 'CONTADOR'];
const ADMIN_CONTADOR_RRHH = ['ADMIN', 'CONTADOR', 'RRHH'];
const USUARIO = ['USUARIO'];

const route = (
  httpMethod,
  path,
  subsistema,
  clase,
  metodo,
  opcion,
  perfiles
) => ({
  httpMethod,
  path,
  subsistema,
  clase,
  metodo,
  opcion,
  perfiles,
});

export const OPCIONES_SEGURIDAD = [
  {
    nombre: 'CATALOGOS',
    descripcion: 'Empresas, paises, bancos y cuentas bancarias.',
    orden: 1,
    subsistema: 'Configuración',
    perfiles: ADMIN_RRHH_CONTADOR,
  },
  {
    nombre: 'RRHH',
    descripcion: 'Personas, cargos y contratos.',
    orden: 2,
    subsistema: 'Recursos Humanos',
    perfiles: ADMIN_RRHH_CONTADOR,
  },
  {
    nombre: 'SOLICITUDES_CUENTA',
    descripcion: 'Revisión de solicitudes para crear cuentas de usuario.',
    orden: 3,
    subsistema: 'Seguridad',
    perfiles: ADMIN_RRHH,
  },
  {
    nombre: 'CONCEPTOS',
    descripcion: 'Conceptos, novedades, horas y aportes de ley.',
    orden: 3,
    subsistema: 'Recursos Humanos',
    perfiles: ADMIN_CONTADOR_RRHH,
  },
  {
    nombre: 'NOMINA',
    descripcion: 'Periodos, prenomina y recibos.',
    orden: 4,
    subsistema: 'Nómina',
    perfiles: ADMIN_RRHH_CONTADOR,
  },
  {
    nombre: 'PRESTAMOS',
    descripcion: 'Prestamos y cuotas del personal.',
    orden: 5,
    subsistema: 'Nómina',
    perfiles: ADMIN_RRHH_CONTADOR,
  },
  {
    nombre: 'SEGURIDAD',
    descripcion: 'Usuarios, perfiles y permisos.',
    orden: 6,
    subsistema: 'Seguridad',
    perfiles: SUPER,
  },
  {
    nombre: 'MIS_DATOS',
    descripcion: 'Datos personales, contrato, prestamos y afiliaciones.',
    orden: 1,
    subsistema: 'Autoservicio',
    perfiles: USUARIO,
  },
  {
    nombre: 'MIS_RECIBOS',
    descripcion: 'Recibos de pago propios.',
    orden: 2,
    subsistema: 'Autoservicio',
    perfiles: USUARIO,
  },
];

export const RUTAS_CON_PERMISO = [
  route('GET', '/catalogos/paises', 'Configuración', 'Pais', 'getPaises', 'CATALOGOS', ADMIN_RRHH_CONTADOR),
  route('GET', '/catalogos/bancos', 'Configuración', 'Banco', 'getBancos', 'CATALOGOS', ADMIN_RRHH_CONTADOR),
  route('GET', '/catalogos/empresas', 'Configuración', 'Empresa', 'getEmpresas', 'CATALOGOS', ADMIN_RRHH_CONTADOR),
  route('GET', '/catalogos/empresas/:id', 'Configuración', 'Empresa', 'getEmpresa', 'CATALOGOS', ADMIN_RRHH_CONTADOR),
  route('POST', '/catalogos/empresas', 'Configuración', 'Empresa', 'postEmpresa', 'CATALOGOS', SUPER),
  route('PATCH', '/catalogos/empresas/:id', 'Configuración', 'Empresa', 'patchEmpresa', 'CATALOGOS', SUPER),
  route('GET', '/catalogos/cuentas-bancarias', 'Configuración', 'CuentaBancaria', 'getCuentasBancarias', 'CATALOGOS', ADMIN_RRHH_CONTADOR),
  route('GET', '/catalogos/cuentas-bancarias/:id', 'Configuración', 'CuentaBancaria', 'getCuentaBancaria', 'CATALOGOS', ADMIN_RRHH_CONTADOR),
  route('POST', '/catalogos/cuentas-bancarias', 'Configuración', 'CuentaBancaria', 'postCuentaBancaria', 'CATALOGOS', ADMIN_RRHH),
  route('PATCH', '/catalogos/cuentas-bancarias/:id', 'Configuración', 'CuentaBancaria', 'patchCuentaBancaria', 'CATALOGOS', ADMIN_RRHH),
  route('DELETE', '/catalogos/cuentas-bancarias/:id', 'Configuración', 'CuentaBancaria', 'deleteCuentaBancaria', 'CATALOGOS', ADMIN_RRHH),

  route('GET', '/rrhh/personas', 'Recursos Humanos', 'Persona', 'getPersonas', 'RRHH', ADMIN_RRHH_CONTADOR),
  route('GET', '/rrhh/personas/:id', 'Recursos Humanos', 'Persona', 'getPersona', 'RRHH', ADMIN_RRHH_CONTADOR),
  route('POST', '/rrhh/personas', 'Recursos Humanos', 'Persona', 'postPersona', 'RRHH', ADMIN_RRHH),
  route('PATCH', '/rrhh/personas/:id', 'Recursos Humanos', 'Persona', 'patchPersona', 'RRHH', ADMIN_RRHH),
  route('DELETE', '/rrhh/personas/:id', 'Recursos Humanos', 'Persona', 'deletePersona', 'RRHH', ADMIN_RRHH),
  route('GET', '/rrhh/cargos', 'Recursos Humanos', 'Cargo', 'getCargos', 'RRHH', ADMIN_RRHH_CONTADOR),
  route('GET', '/rrhh/cargos/:id', 'Recursos Humanos', 'Cargo', 'getCargo', 'RRHH', ADMIN_RRHH_CONTADOR),
  route('POST', '/rrhh/cargos', 'Recursos Humanos', 'Cargo', 'postCargo', 'RRHH', ADMIN_RRHH),
  route('PATCH', '/rrhh/cargos/:id', 'Recursos Humanos', 'Cargo', 'patchCargo', 'RRHH', ADMIN_RRHH),
  route('DELETE', '/rrhh/cargos/:id', 'Recursos Humanos', 'Cargo', 'deleteCargo', 'RRHH', ADMIN_RRHH),
  route('GET', '/rrhh/contratos', 'Recursos Humanos', 'Contrato', 'getContratos', 'RRHH', ADMIN_RRHH_CONTADOR),
  route('GET', '/rrhh/contratos/:id', 'Recursos Humanos', 'Contrato', 'getContrato', 'RRHH', ADMIN_RRHH_CONTADOR),
  route('POST', '/rrhh/contratos', 'Recursos Humanos', 'Contrato', 'postContrato', 'RRHH', ADMIN_RRHH),
  route('PATCH', '/rrhh/contratos/:id', 'Recursos Humanos', 'Contrato', 'patchContrato', 'RRHH', ADMIN_RRHH),
  route('PATCH', '/rrhh/contratos/:id/estado', 'Recursos Humanos', 'Contrato', 'patchEstadoContrato', 'RRHH', ADMIN_RRHH),
  route('GET', '/rrhh/contratos/:id/salarios', 'Recursos Humanos', 'ContratoSalario', 'getHistorialSalarios', 'RRHH', ADMIN_RRHH_CONTADOR),
  route('POST', '/rrhh/contratos/:id/salarios', 'Recursos Humanos', 'ContratoSalario', 'postCambioSalario', 'RRHH', ADMIN_RRHH),

  route('GET', '/conceptos/conceptos/asignaciones', 'Recursos Humanos', 'ConceptoPersona', 'getAsignaciones', 'CONCEPTOS', ADMIN_RRHH_CONTADOR),
  route('GET', '/conceptos/conceptos/asignaciones/:id', 'Recursos Humanos', 'ConceptoPersona', 'getAsignacion', 'CONCEPTOS', ADMIN_RRHH_CONTADOR),
  route('POST', '/conceptos/conceptos/asignaciones', 'Recursos Humanos', 'ConceptoPersona', 'postAsignacion', 'CONCEPTOS', ADMIN_RRHH),
  route('PATCH', '/conceptos/conceptos/asignaciones/:id', 'Recursos Humanos', 'ConceptoPersona', 'patchAsignacion', 'CONCEPTOS', ADMIN_RRHH),
  route('PATCH', '/conceptos/conceptos/asignaciones/:id/terminar', 'Recursos Humanos', 'ConceptoPersona', 'patchTerminarAsignacion', 'CONCEPTOS', ADMIN_RRHH),
  route('DELETE', '/conceptos/conceptos/asignaciones/:id', 'Recursos Humanos', 'ConceptoPersona', 'deleteAsignacion', 'CONCEPTOS', ADMIN_RRHH),
  route('GET', '/conceptos/conceptos', 'Recursos Humanos', 'Concepto', 'getConceptos', 'CONCEPTOS', ADMIN_CONTADOR_RRHH),
  route('POST', '/conceptos/conceptos', 'Recursos Humanos', 'Concepto', 'postConcepto', 'CONCEPTOS', ADMIN_CONTADOR),
  route('GET', '/conceptos/conceptos/:id', 'Recursos Humanos', 'Concepto', 'getConcepto', 'CONCEPTOS', ADMIN_CONTADOR_RRHH),
  route('PATCH', '/conceptos/conceptos/:id', 'Recursos Humanos', 'Concepto', 'patchConcepto', 'CONCEPTOS', ADMIN_CONTADOR),
  route('PATCH', '/conceptos/conceptos/:id/desactivar', 'Recursos Humanos', 'Concepto', 'patchDesactivarConcepto', 'CONCEPTOS', ADMIN_CONTADOR),
  route('DELETE', '/conceptos/conceptos/:id', 'Recursos Humanos', 'Concepto', 'deleteConcepto', 'CONCEPTOS', ADMIN_CONTADOR),
  route('GET', '/conceptos/novedades', 'Recursos Humanos', 'Novedad', 'getNovedades', 'CONCEPTOS', ADMIN_RRHH_CONTADOR),
  route('POST', '/conceptos/novedades', 'Recursos Humanos', 'Novedad', 'postNovedad', 'CONCEPTOS', ADMIN_RRHH),
  route('GET', '/conceptos/novedades/:id', 'Recursos Humanos', 'Novedad', 'getNovedad', 'CONCEPTOS', ADMIN_RRHH_CONTADOR),
  route('PATCH', '/conceptos/novedades/:id', 'Recursos Humanos', 'Novedad', 'patchNovedad', 'CONCEPTOS', ADMIN_RRHH),
  route('PATCH', '/conceptos/novedades/:id/estado', 'Recursos Humanos', 'Novedad', 'patchEstadoNovedad', 'CONCEPTOS', ADMIN_RRHH_CONTADOR),
  route('DELETE', '/conceptos/novedades/:id', 'Recursos Humanos', 'Novedad', 'deleteNovedad', 'CONCEPTOS', ADMIN_RRHH),
  route('GET', '/conceptos/horas', 'Recursos Humanos', 'RegistroHoras', 'getRegistrosHoras', 'CONCEPTOS', ADMIN_RRHH_CONTADOR),
  route('POST', '/conceptos/horas', 'Recursos Humanos', 'RegistroHoras', 'postRegistroHoras', 'CONCEPTOS', ADMIN_RRHH),
  route('GET', '/conceptos/horas/:id', 'Recursos Humanos', 'RegistroHoras', 'getRegistroHoras', 'CONCEPTOS', ADMIN_RRHH_CONTADOR),
  route('PATCH', '/conceptos/horas/:id', 'Recursos Humanos', 'RegistroHoras', 'patchRegistroHoras', 'CONCEPTOS', ADMIN_RRHH),
  route('PATCH', '/conceptos/horas/:id/estado', 'Recursos Humanos', 'RegistroHoras', 'patchEstadoRegistroHoras', 'CONCEPTOS', ADMIN_RRHH_CONTADOR),
  route('DELETE', '/conceptos/horas/:id', 'Recursos Humanos', 'RegistroHoras', 'deleteRegistroHoras', 'CONCEPTOS', ADMIN_RRHH),
  route('GET', '/conceptos/aportes/tipos', 'Recursos Humanos', 'TipoAporteLey', 'getTiposAporte', 'CONCEPTOS', ADMIN_RRHH_CONTADOR),
  route('GET', '/conceptos/aportes/parametros', 'Recursos Humanos', 'ParametroAporteLey', 'getParametrosAporte', 'CONCEPTOS', ADMIN_RRHH_CONTADOR),
  route('POST', '/conceptos/aportes/parametros', 'Recursos Humanos', 'ParametroAporteLey', 'postParametroAporte', 'CONCEPTOS', ADMIN_CONTADOR),
  route('PATCH', '/conceptos/aportes/parametros/:id', 'Recursos Humanos', 'ParametroAporteLey', 'patchParametroAporte', 'CONCEPTOS', ADMIN_CONTADOR),
  route('GET', '/conceptos/aportes/afiliaciones', 'Recursos Humanos', 'AfiliacionLey', 'getAfiliaciones', 'CONCEPTOS', ADMIN_RRHH_CONTADOR),
  route('POST', '/conceptos/aportes/afiliaciones', 'Recursos Humanos', 'AfiliacionLey', 'postAfiliacion', 'CONCEPTOS', ADMIN_RRHH),
  route('PATCH', '/conceptos/aportes/afiliaciones/:id', 'Recursos Humanos', 'AfiliacionLey', 'patchAfiliacion', 'CONCEPTOS', ADMIN_RRHH),
  route('DELETE', '/conceptos/aportes/afiliaciones/:id', 'Recursos Humanos', 'AfiliacionLey', 'deleteAfiliacion', 'CONCEPTOS', ADMIN_RRHH),

  route('GET', '/nomina/periodos', 'Nómina', 'PeriodoNomina', 'getPeriodosNomina', 'NOMINA', ADMIN_RRHH_CONTADOR),
  route('POST', '/nomina/periodos', 'Nómina', 'PeriodoNomina', 'postPeriodoNomina', 'NOMINA', ADMIN_CONTADOR),
  route('PATCH', '/nomina/periodos/:periodoId', 'Nómina', 'PeriodoNomina', 'patchPeriodoNomina', 'NOMINA', ADMIN_CONTADOR),
  route('PATCH', '/nomina/periodos/:periodoId/estado', 'Nómina', 'PeriodoNomina', 'patchEstadoPeriodoNomina', 'NOMINA', ADMIN_CONTADOR),
  route('DELETE', '/nomina/periodos/:periodoId', 'Nómina', 'PeriodoNomina', 'deletePeriodoNomina', 'NOMINA', ADMIN_CONTADOR),
  route('POST', '/nomina/periodos/:periodoId/procesar', 'Nómina', 'PeriodoNomina', 'postProcesarNomina', 'NOMINA', ADMIN_CONTADOR),
  route('GET', '/nomina/prenomina/:periodoId', 'Nómina', 'Prenomina', 'getPrenomina', 'NOMINA', ADMIN_RRHH_CONTADOR),
  route('POST', '/nomina/prenomina/:periodoId/calcular', 'Nómina', 'Prenomina', 'postCalcularPrenomina', 'NOMINA', ADMIN_CONTADOR),
  route('POST', '/nomina/prenomina/:periodoId/recalcular', 'Nómina', 'Prenomina', 'postRecalcularPrenomina', 'NOMINA', ADMIN_CONTADOR),
  route('PATCH', '/nomina/prenomina/:periodoId/aprobar', 'Nómina', 'Prenomina', 'patchAprobarPrenomina', 'NOMINA', ADMIN_CONTADOR),
  route('DELETE', '/nomina/prenomina/:periodoId', 'Nómina', 'Prenomina', 'deleteDescartarPrenomina', 'NOMINA', ADMIN_CONTADOR),
  route('POST', '/nomina/prenomina/:periodoId/procesar', 'Nómina', 'Prenomina', 'postProcesarNomina', 'NOMINA', ADMIN_CONTADOR),
  route('GET', '/nomina/dashboard', 'Nómina', 'DashboardNomina', 'getDashboardNomina', 'NOMINA', ADMIN_CONTADOR),
  route('GET', '/nomina/recibos', 'Nómina', 'ReciboPago', 'getRecibos', 'NOMINA', ADMIN_RRHH_CONTADOR),
  route('GET', '/nomina/recibos/:reciboId', 'Nómina', 'ReciboPago', 'getRecibo', 'NOMINA', ADMIN_RRHH_CONTADOR),
  route('PATCH', '/nomina/recibos/:reciboId/pagar', 'Nómina', 'ReciboPago', 'patchPagarRecibo', 'NOMINA', ADMIN_CONTADOR),

  route('GET', '/prestamos', 'Nómina', 'Prestamo', 'getPrestamos', 'PRESTAMOS', ADMIN_RRHH_CONTADOR),
  route('GET', '/prestamos/:id', 'Nómina', 'Prestamo', 'getPrestamo', 'PRESTAMOS', ADMIN_RRHH_CONTADOR),
  route('POST', '/prestamos', 'Nómina', 'Prestamo', 'postPrestamo', 'PRESTAMOS', ADMIN_RRHH),
  route('PATCH', '/prestamos/:id', 'Nómina', 'Prestamo', 'patchPrestamo', 'PRESTAMOS', ADMIN_RRHH),
  route('PATCH', '/prestamos/:id/aprobar', 'Nómina', 'Prestamo', 'patchAprobarPrestamo', 'PRESTAMOS', ADMIN_CONTADOR),
  route('GET', '/prestamos/:id/cuotas', 'Nómina', 'CuotaPrestamo', 'getCuotas', 'PRESTAMOS', ADMIN_RRHH_CONTADOR),
  route('PATCH', '/prestamos/cuotas/:id', 'Nómina', 'CuotaPrestamo', 'patchCuota', 'PRESTAMOS', ADMIN_CONTADOR),

  route('GET', '/seguridad/usuarios', 'Seguridad', 'Usuario', 'getUsuarios', 'SEGURIDAD', SUPER),
  route('GET', '/seguridad/solicitudes-cuenta', 'Seguridad', 'SolicitudCuenta', 'getSolicitudesCuenta', 'SOLICITUDES_CUENTA', ADMIN_RRHH),
  route('PATCH', '/seguridad/solicitudes-cuenta/:id/aprobar', 'Seguridad', 'SolicitudCuenta', 'patchAprobarSolicitudCuenta', 'SOLICITUDES_CUENTA', ADMIN_RRHH),
  route('PATCH', '/seguridad/solicitudes-cuenta/:id/rechazar', 'Seguridad', 'SolicitudCuenta', 'patchRechazarSolicitudCuenta', 'SOLICITUDES_CUENTA', ADMIN_RRHH),
  route('POST', '/seguridad/usuarios', 'Seguridad', 'Usuario', 'postUsuario', 'SEGURIDAD', SUPER),
  route('PATCH', '/seguridad/usuarios/:id', 'Seguridad', 'Usuario', 'patchUsuario', 'SEGURIDAD', SUPER),
  route('PATCH', '/seguridad/usuarios/:id/estado', 'Seguridad', 'Usuario', 'patchEstadoUsuario', 'SEGURIDAD', SUPER),
  route('POST', '/seguridad/usuarios/:id/restablecer-clave', 'Seguridad', 'Usuario', 'postRestablecerClave', 'SEGURIDAD', SUPER),
  route('POST', '/seguridad/usuarios/:id/bloqueo', 'Seguridad', 'Usuario', 'postBloqueoUsuario', 'SEGURIDAD', SUPER),
  route('GET', '/seguridad/perfiles', 'Seguridad', 'Perfil', 'getPerfiles', 'SEGURIDAD', SUPER),
  route('POST', '/seguridad/perfiles', 'Seguridad', 'Perfil', 'postPerfil', 'SEGURIDAD', SUPER),
  route('PATCH', '/seguridad/perfiles/:id', 'Seguridad', 'Perfil', 'patchPerfil', 'SEGURIDAD', SUPER),
  route('DELETE', '/seguridad/perfiles/:id', 'Seguridad', 'Perfil', 'deletePerfil', 'SEGURIDAD', SUPER),
  route('GET', '/seguridad/opciones', 'Seguridad', 'Permiso', 'getOpciones', 'SEGURIDAD', SUPER),
  route('GET', '/seguridad/metodos', 'Seguridad', 'Permiso', 'getMetodos', 'SEGURIDAD', SUPER),
  route('GET', '/seguridad/perfiles/:id/permisos', 'Seguridad', 'Permiso', 'getPermisosPerfil', 'SEGURIDAD', SUPER),
  route('PUT', '/seguridad/perfiles/:id/permisos', 'Seguridad', 'Permiso', 'putPermisosPerfil', 'SEGURIDAD', SUPER),

  route('GET', '/mis/perfil', 'Autoservicio', 'Perfil', 'getMisPerfil', 'MIS_DATOS', USUARIO),
  route('GET', '/mis/contrato', 'Autoservicio', 'Contrato', 'getMiContrato', 'MIS_DATOS', USUARIO),
  route('GET', '/mis/recibos', 'Autoservicio', 'ReciboPago', 'getMisRecibos', 'MIS_RECIBOS', USUARIO),
  route('GET', '/mis/recibos/:id', 'Autoservicio', 'ReciboPago', 'getMiRecibo', 'MIS_RECIBOS', USUARIO),
  route('GET', '/mis/prestamos', 'Autoservicio', 'Prestamo', 'getMisPrestamos', 'MIS_DATOS', USUARIO),
  route('GET', '/mis/prestamos/:id', 'Autoservicio', 'Prestamo', 'getMiPrestamo', 'MIS_DATOS', USUARIO),
  route('GET', '/mis/prestamos/:id/cuotas', 'Autoservicio', 'CuotaPrestamo', 'getMisCuotas', 'MIS_DATOS', USUARIO),
  route('GET', '/mis/cuentas-bancarias', 'Autoservicio', 'CuentaBancaria', 'getMisCuentasBancarias', 'MIS_DATOS', USUARIO),
  route('GET', '/mis/cuentas-bancarias/:id', 'Autoservicio', 'CuentaBancaria', 'getMiCuentaBancaria', 'MIS_DATOS', USUARIO),
  route('GET', '/mis/afiliaciones', 'Autoservicio', 'AfiliacionLey', 'getMisAfiliaciones', 'MIS_DATOS', USUARIO),
];

export const SUBSISTEMAS_SEGURIDAD = [
  {
    nombre: 'Configuración',
    descripcion: 'Datos maestros y configuracion general.',
  },
  {
    nombre: 'Recursos Humanos',
    descripcion: 'Personal, contratos, conceptos y novedades.',
  },
  { nombre: 'Nómina', descripcion: 'Procesamiento, recibos y prestamos.' },
  { nombre: 'Seguridad', descripcion: 'Usuarios, perfiles y permisos.' },
  { nombre: 'Autoservicio', descripcion: 'Consultas propias del trabajador.' },
];

export function buscarRutaConPermiso(httpMethod, pathname) {
  const path = String(pathname || '').split('?')[0];
  return RUTAS_CON_PERMISO.find((ruta) => {
    if (ruta.httpMethod !== String(httpMethod).toUpperCase()) return false;
    const segmentos = ruta.path.split('/');
    const expresion = new RegExp(
      `^${segmentos
        .map((segmento) =>
          segmento.startsWith(':')
            ? '[^/]+'
            : segmento.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        )
        .join('/')}/?$`
    );
    return expresion.test(path);
  }) || null;
}
