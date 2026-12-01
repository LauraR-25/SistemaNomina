import { useEffect, useMemo, useState } from 'react';
import { ReciboDetalle } from '../../components/nomina-recibos/ReciboDetalle/index.js';
import { TablaRecibos } from '../../components/nomina-recibos/TablaRecibos/index.js';
import { etiquetaPeriodo, monedaDe } from '../../components/nomina-recibos/nominaRecibos.helpers.js';
import {
  Button,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Toolbar,
} from '../../components/common/index.js';
import { useAccionesPermitidas } from '../../hooks/auth-rbac/useAccionesPermitidas.js';
import { useAuth } from '../../hooks/auth-rbac/useAuth.js';
import { usePeriodos } from '../../hooks/nomina-recibos/usePeriodos.js';
import { useRecibos } from '../../hooks/nomina-recibos/useRecibos.js';
import { useNotificacion } from '../../hooks/ui/useNotificacion.js';
import { useTablaControles } from '../../hooks/ui/useTablaControles.js';
import styles from './RecibosPage.module.css';

const FILTROS_ESTADO = [
  { value: 'PENDIENTE', label: 'Pendientes' },
  { value: 'PAGADO', label: 'Pagados' },
  { value: 'ANULADO', label: 'Anulados' },
];

const METODOS_PAGO = [
  { value: 'TRANSFERENCIA', label: 'Transferencia' },
  { value: 'PAGO_MOVIL', label: 'Pago móvil' },
  { value: 'EFECTIVO', label: 'Efectivo' },
  { value: 'CHEQUE', label: 'Cheque' },
];

export function RecibosPage({ onNavegar }) {
  const { ver: puedeVer, pagar: puedePagar } =
    useAccionesPermitidas('nomina-recibos');
  const { notificar } = useNotificacion();
  const { empresa } = useAuth();
  const { periodos, cargarPeriodos } = usePeriodos(empresa?.id);
  const {
    recibos,
    reciboSeleccionado,
    loading,
    error,
    cargarRecibos,
    obtenerRecibo,
    pagarRecibo,
    limpiarRecibo,
  } = useRecibos();
  const [filtroPeriodo, setFiltroPeriodo] = useState(() => sessionStorage.getItem('periodoActivoId') ?? '');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [pago, setPago] = useState(null);
  const [metodoPago, setMetodoPago] = useState('');
  const [referenciaPago, setReferenciaPago] = useState('');

  useEffect(() => { cargarPeriodos(); }, [cargarPeriodos]);

  const periodoActivo = useMemo(() =>
    periodos.find((item) => String(item.id) === String(filtroPeriodo)) ?? periodos[0] ?? null,
    [periodos, filtroPeriodo]
  );
  const filtroPeriodoValido = periodoActivo ? String(periodoActivo.id) : filtroPeriodo;

  useEffect(() => {
    if (periodoActivo) {
      sessionStorage.setItem('periodoActivoId', String(periodoActivo.id));
      cargarRecibos({ periodoId: periodoActivo.id, estado: filtroEstado });
    }
  }, [periodoActivo, filtroEstado, cargarRecibos]);

  const tabla = useTablaControles(recibos, {
    campos: ['nombre', 'empleado.cedula', 'persona.cedula', 'periodo_id', 'metodo_pago', 'estado'],
  });
  const moneda = monedaDe(empresa);
  const opcionesPeriodos = periodos.map((periodo) => ({ value: String(periodo.id), label: etiquetaPeriodo(periodo) }));

  function cambiarPeriodo(id) {
    setFiltroPeriodo(id);
    sessionStorage.setItem('periodoActivoId', id);
    tabla.setPagina(1);
    tabla.setBusqueda('');
  }

  function abrirPago(recibo) {
    setPago(recibo);
    setMetodoPago('');
    setReferenciaPago('');
  }

  async function confirmarPago() {
    if (!pago || !metodoPago) return;
    const data = await pagarRecibo(pago.id, {
      metodo_pago: metodoPago,
      referencia_pago: referenciaPago,
    });
    if (data) {
      setPago(null);
      await cargarPeriodos();
      await cargarRecibos({ periodoId: periodoActivo?.id, estado: filtroEstado });
      notificar({ tipo: 'success', titulo: 'Pago registrado', mensaje: 'El recibo fue marcado como pagado.' });
    }
  }

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo="Recibos de Pago"
        descripcion="Consulta los comprobantes reales y registra su estado de pago."
        breadcrumbs={[{ label: 'Nómina', onClick: onNavegar ? () => onNavegar('/nomina') : undefined }, { label: 'Recibos' }]}
        badge={{ etiqueta: loading ? 'Cargando' : 'Datos reales', variante: 'info' }}
      />

      <Toolbar
        search={<SearchInput value={tabla.busqueda} onValueChange={tabla.setBusqueda} placeholder="Buscar por empleado, método o estado" ariaLabel="Buscar recibos" />}
        filters={
          <>
            <Select size="sm" value={filtroPeriodoValido} onChange={(evento) => cambiarPeriodo(evento.target.value)} options={opcionesPeriodos} placeholder="Seleccione un período" aria-label="Filtrar recibos por período" />
            <Select size="sm" value={filtroEstado} onChange={(evento) => setFiltroEstado(evento.target.value)} options={FILTROS_ESTADO} placeholder="Todos los estados" aria-label="Filtrar recibos por estado" />
          </>
        }
      />

      <div className={styles.contenido}>
        {recibos.length === 0 ? (
          <EmptyState titulo="Sin recibos para mostrar" mensaje={error || 'No hay recibos que coincidan con los filtros seleccionados.'} image={false} />
        ) : (
          <>
            <TablaRecibos
              filas={tabla.filasVisibles}
              periodos={periodos}
              moneda={moneda}
              loading={loading}
              error={error}
              onRetry={() => cargarRecibos({ periodoId: periodoActivo?.id, estado: filtroEstado })}
              onVer={puedeVer ? (recibo) => obtenerRecibo(recibo.id) : undefined}
              onPagar={puedePagar ? abrirPago : undefined}
              orden={{ key: tabla.orden.campo, dir: tabla.orden.direccion }}
              onSort={({ key }) => tabla.cambiarOrden(key)}
            />
            <Pagination page={tabla.pagina} total={tabla.total} pageSize={tabla.tamPagina} onChange={tabla.setPagina} onPageSizeChange={tabla.setTamPagina} />
          </>
        )}
      </div>

      <Modal abierto={Boolean(reciboSeleccionado)} onClose={limpiarRecibo} titulo="Detalle del recibo" descripcion="Documento de pago del empleado seleccionado." size="lg">
        {reciboSeleccionado && (
          <ReciboDetalle recibo={reciboSeleccionado} empresa={empresa} periodo={reciboSeleccionado.periodo ?? periodoActivo} moneda={moneda} />
        )}
      </Modal>

      <Modal abierto={puedePagar && Boolean(pago)} onClose={() => setPago(null)} titulo="Registrar pago" descripcion="Indica el método y la referencia del pago." size="sm">
        {pago && (
          <div className={styles.formularioPago}>
            <Select
              value={metodoPago}
              onChange={(evento) => setMetodoPago(evento.target.value)}
              options={METODOS_PAGO}
              placeholder="Seleccione un método"
              disabled={loading}
            />
            <Input
              value={referenciaPago}
              onChange={(evento) => setReferenciaPago(evento.target.value)}
              placeholder="Referencia bancaria o comprobante"
              disabled={loading}
            />
            <div className={styles.accionesPago}>
              <Button variant="secondary" onClick={() => setPago(null)} disabled={loading}>Cancelar</Button>
              <Button iconLeft="check" onClick={confirmarPago} loading={loading} disabled={!metodoPago || ((metodoPago === 'TRANSFERENCIA' || metodoPago === 'PAGO_MOVIL') && !referenciaPago)}>Marcar pagado</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default RecibosPage;
