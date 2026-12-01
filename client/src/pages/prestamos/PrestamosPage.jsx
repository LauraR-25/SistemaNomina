import { useEffect, useMemo, useState } from 'react';
import { PrestamoForm } from '../../components/prestamos/PrestamoForm/index.js';
import { TablaPrestamos } from '../../components/prestamos/TablaPrestamos/index.js';
import {
  Button,
  ConfirmDialog,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Toolbar,
} from '../../components/common/index.js';
import { useAccionesPermitidas } from '../../hooks/auth-rbac/useAccionesPermitidas.js';
import { useAuth } from '../../hooks/auth-rbac/useAuth.js';
import { useConceptos } from '../../hooks/conceptos-novedades-ley/useConceptos.js';
import { usePrestamos } from '../../hooks/prestamos/usePrestamos.js';
import { useContratos } from '../../hooks/rrhh-contratos/useContratos.js';
import { useNotificacion } from '../../hooks/ui/useNotificacion.js';
import { useTablaControles } from '../../hooks/ui/useTablaControles.js';
import styles from './PrestamosPage.module.css';

const FILTROS_ESTADO = [
  { value: 'SOLICITADO', label: 'Solicitados' },
  { value: 'ACTIVO', label: 'Activos' },
  { value: 'PAGADO', label: 'Pagados' },
  { value: 'ANULADO', label: 'Anulados' },
];

export function PrestamosPage({ onNavegar }) {
  const {
    crear: puedeCrear,
    eliminar: puedeAnular,
    aprobar: puedeAprobar,
  } = useAccionesPermitidas('prestamos-prestamos');
  const { notificar } = useNotificacion();
  const { empresa } = useAuth();
  const { prestamos, loading, error, cargarPrestamos, crearPrestamo, anularPrestamo, aprobarPrestamo } =
    usePrestamos(empresa?.id);
  const { contratos, cargarContratos } = useContratos({ empresaId: empresa?.id });
  const { conceptos, cargarConceptos } = useConceptos(empresa?.id);
  const [filtroEstado, setFiltroEstado] = useState('');
  const [modal, setModal] = useState({ abierto: false });
  const [confirmacion, setConfirmacion] = useState(null);

  useEffect(() => {
    cargarPrestamos();
    cargarContratos();
    cargarConceptos();
  }, [cargarPrestamos, cargarContratos, cargarConceptos]);

  const registros = useMemo(() => {
    if (!filtroEstado) return prestamos;
    return prestamos.filter((prestamo) => prestamo.estado === filtroEstado);
  }, [filtroEstado, prestamos]);

  const tabla = useTablaControles(registros, {
    campos: ['persona_id', 'monto_aprobado', 'modalidad_descuento', 'nro_cuotas', 'estado'],
  });

  function abrirNuevo() {
    setModal({ abierto: true });
  }

  function cerrarModal() {
    setModal({ abierto: false });
  }

  async function guardar(datos) {
    try {
      await crearPrestamo(datos);
      notificar({
        tipo: 'exito',
        titulo: 'Préstamo registrado',
        mensaje: 'El préstamo y sus cuotas se guardaron en la base de datos.',
      });
      cerrarModal();
    } catch (err) {
      notificar({
        tipo: 'error',
        titulo: 'No se pudo guardar',
        mensaje: err.message || 'Intenta nuevamente.',
      });
    }
  }

  async function confirmarAnulacion() {
    try {
      await anularPrestamo(confirmacion.id);
      notificar({
        tipo: 'exito',
        titulo: 'Préstamo anulado',
        mensaje: 'El estado se actualizó en la base de datos.',
      });
    } catch (err) {
      notificar({
        tipo: 'error',
        titulo: 'No se pudo anular',
        mensaje: err.message || 'Intenta nuevamente.',
      });
    } finally {
      setConfirmacion(null);
    }
  }

  async function confirmarAprobacion(prestamo) {
    try {
      await aprobarPrestamo(prestamo.id);
      notificar({
        tipo: 'success',
        titulo: 'Préstamo aprobado',
        mensaje: 'El préstamo pasó a estado activo.',
      });
    } catch (err) {
      notificar({
        tipo: 'error',
        titulo: 'No se pudo aprobar',
        mensaje: err.message || 'Intenta nuevamente.',
      });
    }
  }

  function verCuotas(prestamo) {
    sessionStorage.setItem('prestamoActivoId', String(prestamo.id));
    onNavegar?.({ ruta: '/prestamos', subruta: 'cuotas' });
  }

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo="Préstamos"
        descripcion="Solicita, controla y da seguimiento a los préstamos del personal."
        breadcrumbs={[
          {
            label: 'Préstamos',
            onClick: onNavegar ? () => onNavegar('/prestamos') : undefined,
          },
          { label: 'Préstamos' },
        ]}
        badge={{ etiqueta: `${registros.length} registros`, variante: 'neutral' }}
        actions={puedeCrear ? (
            <Button iconLeft="plus" onClick={abrirNuevo}>
              Nuevo préstamo
            </Button>
          ) : undefined}
      />

      <Toolbar
        search={
          <SearchInput
            value={tabla.busqueda}
            onValueChange={tabla.setBusqueda}
            placeholder="Buscar por persona, monto o estado"
            ariaLabel="Buscar préstamos"
          />
        }
        filters={
          <Select
            size="sm"
            value={filtroEstado}
            onChange={(evento) => setFiltroEstado(evento.target.value)}
            options={FILTROS_ESTADO}
            placeholder="Todos los estados"
            aria-label="Filtrar préstamos por estado"
          />
        }
      />

      <div className={styles.contenido}>
        <TablaPrestamos
          filas={tabla.filasVisibles}
          contratos={contratos}
          loading={loading}
          error={error}
          onRetry={cargarPrestamos}
          onEliminar={puedeAnular ? setConfirmacion : undefined}
          onAprobar={puedeAprobar ? confirmarAprobacion : undefined}
          onVerCuotas={verCuotas}
          orden={{ key: tabla.orden.campo, dir: tabla.orden.direccion }}
          onSort={({ key }) => tabla.cambiarOrden(key)}
        />

        <Pagination
          page={tabla.pagina}
          total={tabla.total}
          pageSize={tabla.tamPagina}
          onChange={tabla.setPagina}
          onPageSizeChange={tabla.setTamPagina}
        />
      </div>

      <Modal
        abierto={modal.abierto}
        onClose={cerrarModal}
        titulo="Nuevo préstamo"
        descripcion="El préstamo se guarda directamente en la base de datos y genera sus cuotas."
        size="lg"
      >
        <div className={styles.formulario}>
          <PrestamoForm
            contratos={contratos}
            conceptos={conceptos}
            onSubmit={guardar}
            onCancel={cerrarModal}
            submitLabel="Registrar préstamo"
          />
        </div>
      </Modal>

      <ConfirmDialog
        abierto={puedeAnular && Boolean(confirmacion)}
        titulo="¿Anular préstamo?"
        mensaje="El préstamo se marcará como anulado en la base de datos."
        textoConfirmar="Anular"
        variante="peligro"
        onConfirmar={confirmarAnulacion}
        onCancelar={() => setConfirmacion(null)}
      />
    </div>
  );
}

export default PrestamosPage;
