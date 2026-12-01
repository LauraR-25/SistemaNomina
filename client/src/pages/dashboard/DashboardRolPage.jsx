import { DataTable, EmptyState, ErrorState, PageHeader, PageSection, Skeleton, StatCard, StatusBadge } from '../../components/common/index.js';
import { useAuth } from '../../hooks/auth-rbac/useAuth.js';
import { useDashboardRol } from '../../hooks/dashboard/useDashboardRol.js';
import { formatFecha, formatMoneda, formatNumero } from '../../utils/formatters.js';
import {
  contarContratosPorVencer,
  contarNovedadesPendientes,
  contarPersonasActivas,
  obtenerAccesosRapidos,
  obtenerNombreEmpresa,
  obtenerNombreUsuario,
  rolPrincipal,
} from './dashboardPage.model.js';
import { etiquetaPeriodo, nombreEmpleado } from '../../components/nomina-recibos/nominaRecibos.helpers.js';
import styles from './DashboardPage.module.css';

function SeccionEstado({ loading, error, cargar, children }) {
  if (loading) return <Skeleton variant="rect" height={180} />;
  if (error) return <ErrorState error={error} onRetry={cargar} />;
  return children;
}

function Indicadores({ items, loading }) {
  if (loading) {
    return (
      <div className={styles.indicadores}>
        {items.map((item) => <Skeleton key={item.id} variant="rect" height={100} />)}
      </div>
    );
  }
  return (
    <div className={styles.indicadores}>
      {items.map((item) => (
        <StatCard key={item.id} titulo={item.titulo} valor={item.valor} icono={item.icono} />
      ))}
    </div>
  );
}

function DashboardAdmin({ datos, loading, error, cargar, moneda }) {
  const generales = datos?.nomina?.generales ?? {};
  const usuarios = Array.isArray(datos?.usuarios) ? datos.usuarios : [];
  const usuariosColumnas = [
    { key: 'username', header: 'Usuario' },
    { key: 'nombre_completo', header: 'Nombre', render: (valor, usuario) => valor ?? usuario.nombreCompleto ?? nombreEmpleado(usuario) },
    { key: 'estado', header: 'Estado', render: (valor, usuario) => <StatusBadge estado={valor ?? (usuario.activo === false ? 'INACTIVO' : 'ACTIVO')} size="sm" /> },
  ];

  return (
    <>
      <Indicadores
        loading={loading}
        items={[
          { id: 'usuarios', titulo: 'Usuarios registrados', valor: formatNumero(usuarios.length), icono: 'users' },
          { id: 'personas', titulo: 'Personal activo', valor: formatNumero(generales.personas_activas ?? 0), icono: 'users' },
          { id: 'nomina', titulo: 'Nómina total', valor: formatMoneda(generales.nomina_total ?? 0, moneda), icono: 'wallet' },
          { id: 'pendientes', titulo: 'Recibos pendientes', valor: formatNumero(generales.recibos_pendientes ?? 0), icono: 'clock' },
        ]}
      />
      <PageSection titulo="Usuarios" descripcion="Cuentas registradas en esta empresa.">
        <SeccionEstado loading={loading} error={error} cargar={cargar}>
          <DataTable
            datos={usuarios}
            columnas={usuariosColumnas}
            emptyTitle="Sin usuarios"
            emptyMessage="No hay usuarios registrados."
            ariaLabel="Usuarios registrados"
          />
        </SeccionEstado>
      </PageSection>
    </>
  );
}

function DashboardRrhh({ datos, loading, error, cargar }) {
  const personas = Array.isArray(datos?.personas) ? datos.personas : [];
  const contratos = Array.isArray(datos?.contratos) ? datos.contratos : [];
  const novedades = Array.isArray(datos?.novedades) ? datos.novedades : [];
  const porVencer = contratos.filter((contrato) => {
    const hoy = new Date();
    return contrato.estado === 'VIGENTE' && contarContratosPorVencer([contrato], hoy) > 0;
  });
  const columnasContratos = [
    { key: 'persona', header: 'Persona', render: (valor, contrato) => nombreEmpleado(valor ?? contrato.persona) },
    { key: 'cargo', header: 'Cargo', render: (valor, contrato) => valor?.nombre ?? contrato.cargo?.nombre ?? '—' },
    { key: 'fecha_fin', header: 'Vence', render: (valor) => formatFecha(valor) },
  ];
  const columnasNovedades = [
    { key: 'persona', header: 'Persona', render: (valor, novedad) => nombreEmpleado(valor ?? novedad.empleado ?? novedad.persona ?? novedad) },
    { key: 'tipo', header: 'Novedad', render: (valor, novedad) => valor ?? novedad.descripcion ?? novedad.concepto?.nombre ?? '—' },
    { key: 'fecha_inicio', header: 'Desde', render: (valor) => formatFecha(valor) },
    { key: 'estado', header: 'Estado', render: (valor) => <StatusBadge estado={valor ?? 'PENDIENTE'} size="sm" /> },
  ];

  return (
    <>
      <Indicadores
        loading={loading}
        items={[
          { id: 'personal', titulo: 'Personal activo', valor: formatNumero(contarPersonasActivas(personas)), icono: 'users' },
          { id: 'contratos', titulo: 'Contratos por vencer (30 días)', valor: formatNumero(contarContratosPorVencer(contratos)), icono: 'calendar' },
          { id: 'novedades', titulo: 'Novedades pendientes', valor: formatNumero(contarNovedadesPendientes(novedades)), icono: 'clock' },
        ]}
      />
      <PageSection titulo="Contratos próximos a vencer" descripcion="Vigentes con fecha de finalización dentro de 30 días.">
        <SeccionEstado loading={loading} error={error} cargar={cargar}>
          <DataTable
            datos={porVencer}
            columnas={columnasContratos}
            emptyTitle="Sin contratos próximos a vencer"
            emptyMessage="No hay contratos vigentes que finalicen en los próximos 30 días."
            ariaLabel="Contratos próximos a vencer"
          />
        </SeccionEstado>
      </PageSection>
      <PageSection titulo="Novedades pendientes" descripcion="Novedades que requieren revisión.">
        <SeccionEstado loading={loading} error={error} cargar={cargar}>
          <DataTable
            datos={novedades.filter((novedad) => novedad.estado === 'PENDIENTE')}
            columnas={columnasNovedades}
            emptyTitle="Sin novedades pendientes"
            emptyMessage="No hay novedades que requieran revisión."
            ariaLabel="Novedades pendientes"
          />
        </SeccionEstado>
      </PageSection>
    </>
  );
}

function DashboardContador({ datos, loading, moneda }) {
  const periodo = datos?.periodo;
  const ejecucion = datos?.prenomina?.ejecucion;
  const generales = datos?.nomina?.generales ?? {};

  return (
    <Indicadores
      loading={loading}
      items={[
        {
          id: 'periodo',
          titulo: 'Período actual',
          valor: periodo ? etiquetaPeriodo(periodo) : 'Sin período',
          icono: 'calendar',
        },
        {
          id: 'prenomina',
          titulo: 'Estado de prenómina',
          valor: ejecucion?.estado ?? 'No calculada',
          icono: 'clipboard',
        },
        {
          id: 'pendientes',
          titulo: 'Recibos pendientes de pago',
          valor: formatNumero(periodo?.recibos_pendientes ?? generales.recibos_pendientes ?? 0),
          icono: 'clock',
        },
        {
          id: 'total',
          titulo: 'Total de nómina',
          valor: formatMoneda(periodo?.total_nomina ?? generales.nomina_total ?? 0, moneda),
          icono: 'wallet',
        },
      ]}
    />
  );
}

function DashboardUsuario({ datos, loading, error, cargar, moneda }) {
  const recibo = datos?.recibo;
  const prestamo = datos?.prestamoCuota ?? datos?.prestamo;
  const cuota = datos?.cuota;

  return (
    <PageSection titulo="Tu información reciente" descripcion="Solo se muestran datos vinculados a tu usuario.">
      <SeccionEstado loading={loading} error={error} cargar={cargar}>
        <div className={styles.indicadores}>
          <article className={styles.tarjetaUsuario}>
            <h3>Último recibo</h3>
            {recibo ? (
              <>
                <p>{etiquetaPeriodo(recibo.periodo ?? recibo)}</p>
                <strong>{formatMoneda(recibo.neto_pagar ?? recibo.neto, moneda)}</strong>
                <p><StatusBadge estado={recibo.estado ?? 'PENDIENTE'} size="sm" /></p>
              </>
            ) : <p>Aún no tienes recibos disponibles.</p>}
          </article>
          <article className={styles.tarjetaUsuario}>
            <h3>Préstamo activo</h3>
            {prestamo ? (
              <>
                <p>{prestamo.numero ? `Préstamo ${prestamo.numero}` : 'Préstamo'}</p>
                <strong>Saldo: {formatMoneda(prestamo.saldo_pendiente, moneda)}</strong>
              </>
            ) : <p>No tienes préstamos activos.</p>}
          </article>
          <article className={styles.tarjetaUsuario}>
            <h3>Próxima cuota</h3>
            {cuota ? (
              <>
                <p>Vencimiento: {formatFecha(cuota.fecha_vencimiento)}</p>
                <strong>{formatMoneda(cuota.monto_cuota ?? cuota.monto, moneda)}</strong>
              </>
            ) : <p>No tienes cuotas pendientes.</p>}
          </article>
        </div>
      </SeccionEstado>
    </PageSection>
  );
}

export function DashboardRolPage({ onNavegar }) {
  const { sesion } = useAuth();
  const rol = rolPrincipal(sesion);
  const { datos, loading, error, cargar } = useDashboardRol(rol);
  const moneda = sesion?.empresa?.monedaCodigo || 'VES';
  const nombreUsuario = obtenerNombreUsuario(sesion);
  const nombreEmpresa = obtenerNombreEmpresa(sesion);

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo={`Bienvenido, ${nombreUsuario}`}
        descripcion={nombreEmpresa ? `Empresa: ${nombreEmpresa}` : 'No hay una empresa asociada a la sesión.'}
      />
      {!rol ? (
        <EmptyState
          image={false}
          titulo="Perfil sin dashboard"
          mensaje="Tu usuario no tiene un perfil con indicadores configurados."
        />
      ) : error ? (
        <ErrorState error={error} onRetry={cargar} />
      ) : (
        <>
          {rol === 'ADMIN' && (
            <DashboardAdmin datos={datos} loading={loading} error={error} cargar={cargar} moneda={moneda} />
          )}
          {rol === 'RRHH' && (
            <DashboardRrhh datos={datos} loading={loading} error={error} cargar={cargar} />
          )}
          {rol === 'CONTADOR' && (
            <>
              <SeccionEstado loading={loading} error={error} cargar={cargar}>
                <DashboardContador datos={datos} loading={false} moneda={moneda} />
              </SeccionEstado>
              {!loading && !error && !datos?.periodo && (
                <EmptyState image={false} titulo="Sin período actual" mensaje="No hay un período de nómina disponible." />
              )}
            </>
          )}
          {rol === 'USUARIO' && (
            <DashboardUsuario datos={datos} loading={loading} error={error} cargar={cargar} moneda={moneda} />
          )}
          <PageSection titulo="Accesos rápidos" descripcion="Módulos habilitados para tu usuario.">
            {obtenerAccesosRapidos(sesion).length > 0 ? (
              <div className={styles.accesos}>
                {obtenerAccesosRapidos(sesion).map((acceso) => (
                  <button
                    key={acceso.id}
                    type="button"
                    className={styles.acceso}
                    onClick={() => onNavegar?.(acceso.ruta)}
                  >
                    <strong>{acceso.etiqueta}</strong>
                    <span>{acceso.descripcion}</span>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState compact image={false} titulo="Sin accesos disponibles" mensaje="No hay módulos habilitados." />
            )}
          </PageSection>
        </>
      )}
    </div>
  );
}

export default DashboardRolPage;
