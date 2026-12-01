import { useEffect, useMemo, useState } from 'react';
import { TablaPrenomina } from '../../components/nomina-recibos/TablaPrenomina/index.js';
import { ResumenPrenomina } from '../../components/nomina-recibos/ResumenPrenomina/index.js';
import { etiquetaPeriodo, monedaDe } from '../../components/nomina-recibos/nominaRecibos.helpers.js';
import { Button, ConfirmDialog, EmptyState, PageHeader, Pagination, SearchInput, Select, Toolbar } from '../../components/common/index.js';
import { useAccionesPermitidas } from '../../hooks/auth-rbac/useAccionesPermitidas.js';
import { useAuth } from '../../hooks/auth-rbac/useAuth.js';
import { usePeriodos } from '../../hooks/nomina-recibos/usePeriodos.js';
import { usePrenomina } from '../../hooks/nomina-recibos/usePrenomina.js';
import { useNotificacion } from '../../hooks/ui/useNotificacion.js';
import { useTablaControles } from '../../hooks/ui/useTablaControles.js';
import styles from './PrenominaPage.module.css';

export function PrenominaPage({ onNavegar }) {
  const {
    calcular: puedeCalcularPermiso,
    recalcular: puedeRecalcularPermiso,
    aprobar: puedeAprobarPermiso,
    eliminar: puedeDescartarPermiso,
    procesar: puedeProcesarPermiso,
  } = useAccionesPermitidas('nomina-prenomina');
  const { notificar } = useNotificacion();
  const { empresa } = useAuth();
  const { periodos, cargarPeriodos } = usePeriodos(empresa?.id);
  const {
    filas,
    ejecucion,
    loading,
    error,
    cargarPrenomina,
    calcularPrenomina,
    recalcularPrenomina,
    aprobarPrenomina,
    descartarPrenomina,
    procesarNomina,
  } = usePrenomina();
  const [periodoId, setPeriodoId] = useState(() => sessionStorage.getItem('periodoActivoId') ?? '');
  const [confirmacion, setConfirmacion] = useState(null);

  useEffect(() => { cargarPeriodos(); }, [cargarPeriodos]);

  const periodoActivo = useMemo(() =>
    periodos.find((item) => String(item.id) === String(periodoId)) ?? periodos[0] ?? null,
    [periodos, periodoId]
  );
  const periodoIdValido = periodoActivo ? String(periodoActivo.id) : periodoId;

  useEffect(() => {
    if (periodoActivo) {
      sessionStorage.setItem('periodoActivoId', String(periodoActivo.id));
      cargarPrenomina(periodoActivo.id);
    }
  }, [periodoActivo, cargarPrenomina]);

  const tabla = useTablaControles(filas, {
    campos: ['nombre', 'empleado.cedula', 'asignaciones', 'deducciones', 'neto'],
  });
  const moneda = monedaDe(empresa);
  const opcionesPeriodos = periodos.map((periodo) => ({
    value: String(periodo.id),
    label: etiquetaPeriodo(periodo),
  }));
  const estadoEjecucion = ejecucion?.estado ?? null;
  const puedeCalcular = puedeCalcularPermiso && Boolean(periodoActivo)
    && ['BORRADOR', 'PRENOMINA'].includes(periodoActivo.estado)
    && (!ejecucion || estadoEjecucion === 'DESCARTADA');
  const puedeRecalcular = puedeRecalcularPermiso && Boolean(periodoActivo)
    && estadoEjecucion === 'CALCULADA'
    && ['BORRADOR', 'PRENOMINA'].includes(periodoActivo.estado);
  const puedeAprobar = puedeAprobarPermiso && Boolean(periodoActivo)
    && estadoEjecucion === 'CALCULADA'
    && ['BORRADOR', 'PRENOMINA'].includes(periodoActivo.estado);
  const puedeDescartar = puedeDescartarPermiso && estadoEjecucion === 'CALCULADA';
  const puedeProcesar = puedeProcesarPermiso
    && estadoEjecucion === 'APROBADA'
    && periodoActivo?.estado === 'PRENOMINA';

  function cambiarPeriodo(id) {
    setPeriodoId(id);
    sessionStorage.setItem('periodoActivoId', id);
    tabla.setPagina(1);
  }

  async function calcular() {
    if (!periodoActivo) return;
    const data = await calcularPrenomina(periodoActivo.id);
    if (data) notificar({ tipo: 'success', titulo: 'Prenómina calculada', mensaje: 'El cálculo quedó registrado y puede ser aprobado.' });
  }

  async function recalcular() {
    if (!periodoActivo) return;
    const data = await recalcularPrenomina(periodoActivo.id);
    if (data) notificar({ tipo: 'success', titulo: 'Prenómina recalculada', mensaje: 'Se creó una nueva ejecución de cálculo.' });
  }

  async function confirmarAccion() {
    if (!periodoActivo || !confirmacion) return;
    const accion = confirmacion;
    setConfirmacion(null);

    const data = accion === 'aprobar'
      ? await aprobarPrenomina(periodoActivo.id)
      : accion === 'procesar'
        ? await procesarNomina(periodoActivo.id)
        : await descartarPrenomina(periodoActivo.id);

    if (data) {
      if (accion === 'aprobar') {
        notificar({ tipo: 'success', titulo: 'Prenómina aprobada', mensaje: 'La ejecución aprobada está lista para el procesamiento.' });
      } else if (accion === 'procesar') {
        notificar({ tipo: 'success', titulo: 'Nómina procesada', mensaje: 'Se generaron ' + (data.recibos_generados ?? 0) + ' recibos de pago.' });
      } else {
        notificar({ tipo: 'info', titulo: 'Prenómina descartada', mensaje: 'La ejecución fue descartada y el período volvió a borrador.' });
      }
    }
  }

  const resumen = useMemo(() => filas.reduce((totales, fila) => {
    totales.totalAsignaciones += Number(fila.asignaciones || 0);
    totales.totalDeducciones += Number(fila.deducciones || 0);
    totales.totalNeto += Number(fila.neto || 0);
    return totales;
  }, { totalAsignaciones: 0, totalDeducciones: 0, totalNeto: 0 }), [filas]);

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo="Prenómina"
        descripcion="Calcula, revisa, aprueba y procesa asignaciones, deducciones y neto."
        breadcrumbs={[{ label: 'Nómina', onClick: onNavegar ? () => onNavegar('/nomina') : undefined }, { label: 'Prenómina' }]}
        badge={{ etiqueta: ejecucion ? `Ejecución ${ejecucion.numero_ejecucion}` : 'Sin ejecutar', variante: ejecucion?.estado === 'APROBADA' ? 'success' : 'warning' }}
        actions={
          <>
            {puedeCalcular && <Button iconLeft="calculator" onClick={calcular} loading={loading}>Calcular</Button>}
            {puedeRecalcular && <Button iconLeft="refresh" variant="secondary" onClick={recalcular} loading={loading}>Recalcular</Button>}
            {puedeAprobar && <Button iconLeft="check" onClick={() => setConfirmacion('aprobar')} loading={loading}>Aprobar</Button>}
            {puedeDescartar && <Button iconLeft="trash" variant="danger" onClick={() => setConfirmacion('descartar')} loading={loading}>Descartar</Button>}
            {puedeProcesar && <Button iconLeft="clipboard" onClick={() => setConfirmacion('procesar')} loading={loading}>Procesar nómina</Button>}
          </>
        }
      />

      <Toolbar
        search={<SearchInput value={tabla.busqueda} onValueChange={tabla.setBusqueda} placeholder="Buscar por empleado o monto" ariaLabel="Buscar en la prenómina" />}
        filters={<Select size="sm" value={periodoIdValido} onChange={(evento) => cambiarPeriodo(evento.target.value)} options={opcionesPeriodos} placeholder="Seleccione un período" aria-label="Seleccionar período de nómina" />}
      />

      {!periodoActivo ? (
        <EmptyState titulo="Sin períodos disponibles" mensaje="Crea un período antes de calcular la prenómina." image={false} />
      ) : filas.length === 0 ? (
        <EmptyState titulo="Sin prenómina calculada" mensaje={error || 'Calcula el período para generar las filas reales de empleados.'} image={false} />
      ) : (
        <div className={styles.contenido}>
          <ResumenPrenomina filas={filas} resumen={resumen} ejecucion={ejecucion} moneda={moneda} loading={loading} />
          <TablaPrenomina filas={tabla.filasVisibles} totales={resumen} moneda={moneda} loading={loading} error={error} onRetry={() => cargarPrenomina(periodoActivo.id)} orden={{ key: tabla.orden.campo, dir: tabla.orden.direccion }} onSort={({ key }) => tabla.cambiarOrden(key)} />
          <Pagination page={tabla.pagina} total={tabla.total} pageSize={tabla.tamPagina} onChange={tabla.setPagina} onPageSizeChange={tabla.setTamPagina} />
        </div>
      )}

      <ConfirmDialog
        abierto={Boolean(confirmacion)}
        titulo={confirmacion === 'aprobar' ? '¿Aprobar prenómina?' : confirmacion === 'procesar' ? '¿Procesar nómina?' : '¿Descartar prenómina?'}
        mensaje={confirmacion === 'aprobar'
          ? 'La ejecución aprobada quedará congelada hasta el procesamiento posterior.'
          : confirmacion === 'procesar'
            ? 'Se generarán los recibos y se cerrará el período como procesado.'
            : 'La ejecución calculada será marcada como descartada y el período volverá a borrador.'}
        textoConfirmar={confirmacion === 'aprobar' ? 'Aprobar' : confirmacion === 'procesar' ? 'Procesar' : 'Descartar'}
        variante={confirmacion === 'descartar' ? 'peligro' : 'primario'}
        onConfirmar={confirmarAccion}
        onCancelar={() => setConfirmacion(null)}
      />
    </div>
  );
}

export default PrenominaPage;
