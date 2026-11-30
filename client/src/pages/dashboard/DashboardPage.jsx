import { useEffect, useMemo } from 'react';
import { Icon } from '../../assets/icons/Icon.jsx';
import { BarChart } from '../../components/common/charts/BarChart/index.js';
import { DonutChart } from '../../components/common/charts/DonutChart/index.js';
import { EmptyState } from '../../components/common/data/EmptyState/index.js';
import { Skeleton } from '../../components/common/feedback/Skeleton/index.js';
import { PageHeader } from '../../components/common/page/PageHeader/index.js';
import { PageSection } from '../../components/common/page/PageSection/index.js';
import { StatCard } from '../../components/common/ui/StatCard/index.js';
import { useAuth } from '../../hooks/auth-rbac/useAuth.js';
import { useCatalogos } from '../../hooks/catalogos-tenant/useCatalogos.js';
import { usePersonas } from '../../hooks/rrhh-contratos/usePersonas.js';
import { useDashboardNomina } from '../../hooks/nomina-recibos/useDashboardNomina.js';
import { usePrestamos } from '../../hooks/prestamos/usePrestamos.js';
import { formatMoneda, formatNumero } from '../../utils/formatters.js';
import { agruparPorEstado, obtenerAccesosRapidos, obtenerNombreEmpresa, obtenerNombreUsuario } from './dashboardPage.model.js';
import styles from './DashboardPage.module.css';

export function DashboardPage({ onNavegar }) {
  const { sesion } = useAuth();
  const empresaId = sesion?.empresa?.id ?? null;
  const moneda = sesion?.empresa?.monedaCodigo || 'VES';

  const { bancos, loading: cargandoCatalogos, cargarCatalogos } = useCatalogos();
  const { personas, loading: cargandoPersonas, cargarPersonas } = usePersonas(empresaId);
  const { prestamos, loading: cargandoPrestamos, cargarPrestamos } = usePrestamos(empresaId);
  const { datos: dashboardNomina, loading: cargandoDashboard, error: errorDashboard, cargarDashboard } = useDashboardNomina();

  useEffect(() => { cargarCatalogos(); }, [cargarCatalogos]);
  useEffect(() => { cargarPersonas(); }, [cargarPersonas]);
  useEffect(() => { cargarPrestamos(); }, [cargarPrestamos]);
  useEffect(() => { cargarDashboard(); }, [cargarDashboard]);

  const nombreUsuario = obtenerNombreUsuario(sesion);
  const nombreEmpresa = obtenerNombreEmpresa(sesion);
  const generales = dashboardNomina.generales ?? {};
  const personasPorEstado = agruparPorEstado(personas);
  const prestamosPorEstado = agruparPorEstado(prestamos);
  const accesos = obtenerAccesosRapidos(sesion);

  const evolucionPeriodos = useMemo(() =>
    [...(dashboardNomina.periodos ?? [])]
      .reverse()
      .map((periodo) => ({
        etiqueta: periodo.descripcion || periodo.fecha_inicio?.slice(0, 7) || 'Período',
        valor: Number(periodo.total_nomina || 0),
      })),
    [dashboardNomina.periodos]
  );

  const estadoRecibos = useMemo(() => {
    const pendientes = Number(generales.recibos_pendientes || 0);
    const pagados = Number(generales.recibos_pagados || 0);
    return [
      ...(pendientes > 0 ? [{ etiqueta: 'Pendientes', valor: pendientes }] : []),
      ...(pagados > 0 ? [{ etiqueta: 'Pagados', valor: pagados }] : []),
    ];
  }, [generales.recibos_pendientes, generales.recibos_pagados]);

  const indicadoresNomina = [
    { id: 'nomina-total', titulo: 'Total de nómina', valor: formatMoneda(generales.nomina_total || 0, moneda), icono: 'wallet', loading: cargandoDashboard },
    { id: 'recibos-pendientes', titulo: 'Recibos pendientes', valor: formatNumero(generales.recibos_pendientes || 0), icono: 'clock', loading: cargandoDashboard },
    { id: 'recibos-pagados', titulo: 'Recibos pagados', valor: formatNumero(generales.recibos_pagados || 0), icono: 'check', loading: cargandoDashboard },
    { id: 'nomina-pagada', titulo: 'Nómina pagada', valor: formatMoneda(generales.nomina_pagada || 0, moneda), icono: 'credit-card', loading: cargandoDashboard },
  ];

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo={`Bienvenido, ${nombreUsuario}`}
        descripcion={nombreEmpresa ? `Empresa: ${nombreEmpresa}` : 'No hay una empresa asociada a la sesión.'}
      />

      {errorDashboard && <EmptyState compact image={false} titulo="Error al cargar métricas" mensaje={errorDashboard} />}

      <div className={styles.indicadores}>
        {indicadoresNomina.map((indicador) => (
          <StatCard key={indicador.id} titulo={indicador.titulo} valor={indicador.valor} icono={indicador.icono} loading={indicador.loading} />
        ))}
      </div>

      <div className={styles.graficos}>
        <PageSection titulo="Estado de recibos" descripcion="Recibos pendientes y pagados.">
          {cargandoDashboard ? (
            <Skeleton variant="rect" height={200} />
          ) : estadoRecibos.length > 0 ? (
            <DonutChart data={estadoRecibos} height={200} ariaLabel="Estado de recibos de nómina" />
          ) : (
            <EmptyState compact image={false} titulo="Sin datos" mensaje="No hay recibos registrados para mostrar." />
          )}
        </PageSection>

        <PageSection titulo="Evolución de nómina" descripcion="Total calculado por los últimos períodos.">
          {cargandoDashboard ? (
            <Skeleton variant="rect" height={240} />
          ) : evolucionPeriodos.length > 0 ? (
            <BarChart data={evolucionPeriodos} height={240} ariaLabel="Evolución del total de nómina por período" />
          ) : (
            <EmptyState compact image={false} titulo="Sin datos" mensaje="No hay períodos con nómina procesada." />
          )}
        </PageSection>
      </div>

      <div className={styles.graficos}>
        <PageSection titulo="Personas por estado" descripcion="Distribución de las personas registradas.">
          {cargandoPersonas ? (
            <Skeleton variant="rect" height={200} />
          ) : personasPorEstado.length > 0 ? (
            <DonutChart data={personasPorEstado} height={200} ariaLabel="Distribución de personas por estado" />
          ) : (
            <EmptyState compact image={false} titulo="Sin datos" mensaje="No hay personas registradas para mostrar." />
          )}
        </PageSection>

        <PageSection titulo="Préstamos por estado" descripcion="Distribución de los préstamos registrados.">
          {cargandoPrestamos ? (
            <Skeleton variant="rect" height={240} />
          ) : prestamosPorEstado.length > 0 ? (
            <BarChart data={prestamosPorEstado} height={240} ariaLabel="Distribución de préstamos por estado" />
          ) : (
            <EmptyState compact image={false} titulo="Sin datos" mensaje="No hay préstamos registrados para mostrar." />
          )}
        </PageSection>
      </div>

      <PageSection titulo="Accesos rápidos" descripcion="Módulos habilitados para tu usuario.">
        {accesos.length > 0 ? (
          <div className={styles.accesos}>
            {accesos.map((acceso) => (
              <button key={acceso.id} type="button" className={styles.acceso} onClick={() => onNavegar?.(acceso.ruta)}>
                <span className={styles.iconoAcceso} aria-hidden="true"><Icon name={acceso.icono} size={20} /></span>
                <span className={styles.textoAcceso}><strong>{acceso.etiqueta}</strong>{acceso.descripcion && <small>{acceso.descripcion}</small>}</span>
                <Icon name="chevron-right" size={16} className={styles.flechaAcceso} />
              </button>
            ))}
          </div>
        ) : (
          <EmptyState compact image={false} titulo="Sin accesos disponibles" mensaje="Tu usuario no tiene módulos habilitados en este momento." />
        )}
      </PageSection>

      <PageSection titulo="Resumen operativo" descripcion="Indicadores generales actuales.">
        <div className={styles.indicadores}>
          <StatCard titulo="Períodos" valor={formatNumero(generales.periodos_totales || 0)} icono="calendar" loading={cargandoDashboard} />
          <StatCard titulo="Recibos totales" valor={formatNumero(generales.recibos_totales || 0)} icono="receipt" loading={cargandoDashboard} />
          <StatCard titulo="Personas activas" valor={formatNumero(generales.personas_activas || 0)} icono="users" loading={cargandoDashboard} />
          <StatCard titulo="Préstamos activos" valor={formatNumero(generales.prestamos_activos || 0)} icono="wallet" loading={cargandoDashboard} />
        </div>
        {bancos.length > 0 && <div style={{ marginTop: 'var(--space-3)' }}><StatCard titulo="Bancos disponibles" valor={formatNumero(bancos.length)} icono="bank" loading={cargandoCatalogos} /></div>}
      </PageSection>
    </div>
  );
}

export default DashboardPage;
