import { evaluarAccesoRuta } from './ProtectedRoute.jsx';

const rutaProtegida = (path, vista, opcionRequerida = null) => ({
  path,
  vista,
  protegida: true,
  requiereSeguridadNomina: true,
  opcionRequerida,
});

export const RUTAS_APP = [
  {
    path: '/login',
    vista: 'LoginPage',
    protegida: false,
    requiereSeguridadNomina: false,
  },
  {
    path: '/seguridad-nomina',
    vista: 'SeguridadNominaPage',
    protegida: true,
    requiereSeguridadNomina: false,
  },
  rutaProtegida('/cambiar-clave', 'CambiarClavePage'),
  rutaProtegida('/mi-perfil', 'MiPerfilPage'),
  rutaProtegida('/acceso-denegado', 'AccesoDenegadoPage'),
  rutaProtegida('/inicio', 'DashboardPage'),
  rutaProtegida('/catalogos', 'CatalogosPage', 'CATALOGOS'),
  rutaProtegida('/catalogos/empresas', 'EmpresasPage', 'CATALOGOS'),
  rutaProtegida('/catalogos/bancos', 'BancosPage', 'CATALOGOS'),
  rutaProtegida(
    '/catalogos/cuentas-bancarias',
    'CuentasBancariasPage',
    'CATALOGOS'
  ),
  rutaProtegida('/rrhh', 'RrhhPage', 'RRHH'),
  rutaProtegida('/rrhh/personas', 'PersonasPage', 'RRHH'),
  rutaProtegida('/rrhh/cargos', 'CargosPage', 'RRHH'),
  rutaProtegida('/rrhh/contratos', 'ContratosPage', 'RRHH'),
  rutaProtegida(
    '/rrhh/solicitudes-cuenta',
    'SolicitudesCuentaPage',
    'SOLICITUDES_CUENTA'
  ),
  rutaProtegida('/conceptos', 'ConceptosPage', 'CONCEPTOS'),
  rutaProtegida('/conceptos/conceptos', 'ConceptosPage', 'CONCEPTOS'),
  rutaProtegida('/conceptos/novedades', 'NovedadesPage', 'CONCEPTOS'),
  rutaProtegida('/conceptos/registro-horas', 'RegistroHorasPage', 'CONCEPTOS'),
  rutaProtegida('/conceptos/aportes-ley', 'AportesLeyPage', 'CONCEPTOS'),
  rutaProtegida('/nomina', 'NominaPage', 'NOMINA'),
  rutaProtegida('/nomina/periodos', 'PeriodosPage', 'NOMINA'),
  rutaProtegida('/nomina/prenomina', 'PrenominaPage', 'NOMINA'),
  rutaProtegida('/nomina/recibos', 'RecibosPage', 'NOMINA'),
  rutaProtegida('/prestamos', 'PrestamosPage', 'PRESTAMOS'),
  rutaProtegida('/prestamos/prestamos', 'PrestamosPage', 'PRESTAMOS'),
  rutaProtegida('/prestamos/cuotas', 'CuotasPrestamoPage', 'PRESTAMOS'),
  rutaProtegida('/seguridad', 'SeguridadPage', 'SEGURIDAD'),
  rutaProtegida('/seguridad/usuarios', 'UsuariosPage', 'SEGURIDAD'),
  rutaProtegida('/seguridad/perfiles', 'PerfilesPage', 'SEGURIDAD'),
  rutaProtegida('/seguridad/permisos', 'PermisosPage', 'SEGURIDAD'),
  rutaProtegida('/mis', 'MisPage', 'MIS_DATOS'),
  rutaProtegida('/mis/recibos', 'MisRecibosPage', 'MIS_RECIBOS'),
  rutaProtegida('/mis/contrato', 'MiContratoPage', 'MIS_DATOS'),
  rutaProtegida('/mis/prestamos', 'MisPrestamosPage', 'MIS_DATOS'),
];

export function resolverRuta({
  path = '/login',
  sesion = null,
  seguridadNominaAceptada = false,
}) {
  const rutaEncontrada =
    RUTAS_APP.find((r) => r.path === path) || RUTAS_APP[0];

  if (!rutaEncontrada.protegida) {
    return {
      ruta: rutaEncontrada.path,
      vista: rutaEncontrada.vista,
      acceso: { permitido: true, motivo: 'PUBLICA' },
    };
  }

  const acceso = evaluarAccesoRuta({
    sesion,
    seguridadNominaAceptada,
    requiereSeguridadNomina: rutaEncontrada.requiereSeguridadNomina,
    perfilesRequeridos: rutaEncontrada.perfilesRequeridos || [],
    opcionRequerida: rutaEncontrada.opcionRequerida || null,
  });

  if (!acceso.permitido) {
    const fallback =
      RUTAS_APP.find((r) => r.path === acceso.redirigirA) || RUTAS_APP[0];
    return {
      ruta: fallback.path,
      vista: fallback.vista,
      acceso,
    };
  }

  return {
    ruta: rutaEncontrada.path,
    vista: rutaEncontrada.vista,
    acceso,
  };
}

export default resolverRuta;