import { useEffect, useMemo, useState } from 'react';
import { CicloPeriodoStepper } from '../../components/nomina-recibos/CicloPeriodoStepper/index.js';
import { PeriodoForm } from '../../components/nomina-recibos/PeriodoForm/index.js';
import { TablaPeriodos } from '../../components/nomina-recibos/TablaPeriodos/index.js';
import { etiquetaPeriodo } from '../../components/nomina-recibos/nominaRecibos.helpers.js';
import { Button, ConfirmDialog, Modal, PageHeader, Pagination, SearchInput, Select, StatusBadge, Toolbar } from '../../components/common/index.js';
import { useAccionesPermitidas } from '../../hooks/auth-rbac/useAccionesPermitidas.js';
import { useAuth } from '../../hooks/auth-rbac/useAuth.js';
import { usePeriodos } from '../../hooks/nomina-recibos/usePeriodos.js';
import { useNotificacion } from '../../hooks/ui/useNotificacion.js';
import { useTablaControles } from '../../hooks/ui/useTablaControles.js';
import { formatFecha } from '../../utils/formatters.js';
import styles from './PeriodosPage.module.css';

const FILTROS_ESTADO = [
  { value: 'BORRADOR', label: 'Borradores' },
  { value: 'PRENOMINA', label: 'En prenómina' },
  { value: 'PROCESADO', label: 'Procesados' },
  { value: 'PAGADO', label: 'Pagados' },
  { value: 'ANULADO', label: 'Anulados' },
];

export function PeriodosPage({ onNavegar }) {
  const {
    crear: puedeCrear,
    editar: puedeEditar,
    anular: puedeAnular,
    cambiarEstado: puedeCambiarEstado,
  } = useAccionesPermitidas('nomina-periodos');
  const { notificar } = useNotificacion();
  const { empresa } = useAuth();
  const { periodos, loading, error, cargarPeriodos, crearPeriodo, actualizarPeriodo, anularPeriodo, cambiarEstadoPeriodo } = usePeriodos(empresa?.id);
  const [filtroEstado, setFiltroEstado] = useState('');
  const [modal, setModal] = useState({ abierto: false, registro: null });
  const [detalle, setDetalle] = useState(null);
  const [confirmacion, setConfirmacion] = useState(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => { cargarPeriodos(); }, [cargarPeriodos]);

  const registros = useMemo(() => !filtroEstado ? periodos : periodos.filter((periodo) => periodo.estado === filtroEstado), [periodos, filtroEstado]);
  const tabla = useTablaControles(registros, { campos: ['descripcion', 'frecuencia', 'estado', 'fecha_inicio', 'fecha_fin'] });

  function abrirNuevo() { setModal({ abierto: true, registro: null }); }
  function cerrarModal() { setModal({ abierto: false, registro: null }); }

  async function guardar(datos) {
    setGuardando(true);
    const data = modal.registro
      ? await actualizarPeriodo(modal.registro.id, datos)
      : await crearPeriodo(datos);
    setGuardando(false);
    if (data) {
      cerrarModal();
      await cargarPeriodos();
      notificar({ tipo: 'success', titulo: modal.registro ? 'Período actualizado' : 'Período creado', mensaje: 'Los datos quedaron registrados en el servidor.' });
    }
  }

  async function confirmarAnulacion() {
    if (!confirmacion) return;
    setGuardando(true);
    const data = await anularPeriodo(confirmacion.id);
    setGuardando(false);
    setConfirmacion(null);
    if (data) {
      await cargarPeriodos();
      notificar({ tipo: 'success', titulo: 'Período anulado', mensaje: 'El período quedó marcado como ANULADO.' });
    }
  }

  async function cambiarEstado(periodo, estado) {
    setGuardando(true);
    const data = await cambiarEstadoPeriodo(periodo.id, estado);
    setGuardando(false);
    if (data) {
      await cargarPeriodos();
      notificar({ tipo: 'success', titulo: 'Estado actualizado', mensaje: `El período pasó a ${estado}.` });
    }
  }

  function irAPrenomina(periodo) {
    sessionStorage.setItem('periodoActivoId', String(periodo.id));
    onNavegar?.({ ruta: '/nomina', subruta: 'prenomina' });
  }

  function irARecibos(periodo) {
    sessionStorage.setItem('periodoActivoId', String(periodo.id));
    onNavegar?.({ ruta: '/nomina', subruta: 'recibos' });
  }

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo="Períodos de Nómina"
        descripcion="Planifica, controla y da seguimiento a los períodos de pago."
        breadcrumbs={[{ label: 'Nómina', onClick: onNavegar ? () => onNavegar('/nomina') : undefined }, { label: 'Períodos' }]}
        badge={{ etiqueta: loading ? 'Cargando' : 'Datos reales', variante: 'info' }}
        actions={puedeCrear ? <Button iconLeft="plus" onClick={abrirNuevo}>Nuevo período</Button> : undefined}
      />

      <Toolbar
        search={<SearchInput value={tabla.busqueda} onValueChange={tabla.setBusqueda} placeholder="Buscar por descripción, frecuencia o estado" ariaLabel="Buscar períodos" />}
        filters={<Select size="sm" value={filtroEstado} onChange={(evento) => setFiltroEstado(evento.target.value)} options={FILTROS_ESTADO} placeholder="Todos los estados" aria-label="Filtrar períodos por estado" />}
      />

      <div className={styles.contenido}>
        <TablaPeriodos
          filas={tabla.filasVisibles}
          loading={loading}
          error={error}
          onRetry={cargarPeriodos}
          onVerDetalle={setDetalle}
          onEditar={puedeEditar
            ? (periodo) => setModal({ abierto: true, registro: periodo })
            : undefined}
          onAnular={puedeAnular ? setConfirmacion : undefined}
          onCambiarEstado={puedeCambiarEstado ? cambiarEstado : undefined}
          onVerPrenomina={irAPrenomina}
          onVerRecibos={irARecibos}
          orden={{ key: tabla.orden.campo, dir: tabla.orden.direccion }}
          onSort={({ key }) => tabla.cambiarOrden(key)}
        />
        <Pagination page={tabla.pagina} total={tabla.total} pageSize={tabla.tamPagina} onChange={tabla.setPagina} onPageSizeChange={tabla.setTamPagina} />
      </div>

      <Modal abierto={modal.abierto} onClose={cerrarModal} titulo={modal.registro ? 'Editar período' : 'Nuevo período'} descripcion="Los datos se guardan en el servidor." size="md">
        {modal.abierto && (
          <PeriodoForm
            key={modal.registro?.id ?? 'nuevo'}
            initialData={modal.registro ?? undefined}
            onSubmit={guardar}
            onCancel={cerrarModal}
            loading={guardando}
            submitLabel={modal.registro ? 'Guardar cambios' : 'Registrar período'}
          />
        )}
      </Modal>

      <Modal abierto={Boolean(detalle)} onClose={() => setDetalle(null)} titulo="Detalle del período" descripcion={etiquetaPeriodo(detalle)} size="lg">
        {detalle && (
          <div className={styles.detalle}>
            <CicloPeriodoStepper estado={detalle.estado ?? 'BORRADOR'} />
            <dl className={styles.resumen}>
              <div><dt>Período</dt><dd>{etiquetaPeriodo(detalle)}</dd></div>
              <div><dt>Frecuencia</dt><dd>{detalle.frecuencia ?? '—'}</dd></div>
              <div><dt>Inicio</dt><dd>{formatFecha(detalle.fecha_inicio)}</dd></div>
              <div><dt>Fin</dt><dd>{formatFecha(detalle.fecha_fin)}</dd></div>
              <div><dt>Fecha de pago</dt><dd>{formatFecha(detalle.fecha_pago)}</dd></div>
              <div><dt>Estado</dt><dd><StatusBadge estado={detalle.estado ?? 'BORRADOR'} size="sm" /></dd></div>
            </dl>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        abierto={puedeAnular && Boolean(confirmacion)}
        titulo="¿Anular período?"
        mensaje="El período quedará marcado como ANULADO y no podrá volver a estados activos."
        textoConfirmar="Anular"
        variante="peligro"
        loading={guardando}
        onConfirmar={confirmarAnulacion}
        onCancelar={() => setConfirmacion(null)}
      />
    </div>
  );
}

export default PeriodosPage;
