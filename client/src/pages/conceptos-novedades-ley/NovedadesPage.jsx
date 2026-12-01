import { useEffect, useMemo, useState } from 'react';
import { NovedadForm } from '../../components/conceptos-novedades-ley/NovedadForm/index.js';
import { TablaNovedades } from '../../components/conceptos-novedades-ley/TablaNovedades/index.js';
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
import { useNovedades } from '../../hooks/conceptos-novedades-ley/useNovedades.js';
import { usePeriodos } from '../../hooks/nomina-recibos/usePeriodos.js';
import { useContratos } from '../../hooks/rrhh-contratos/useContratos.js';
import { useNotificacion } from '../../hooks/ui/useNotificacion.js';
import { useTablaControles } from '../../hooks/ui/useTablaControles.js';
import styles from './NovedadesPage.module.css';

const FILTROS_ESTADO = [
  { value: 'PENDIENTE', label: 'Pendientes' },
  { value: 'APROBADA', label: 'Aprobadas' },
  { value: 'RECHAZADA', label: 'Rechazadas' },
  { value: 'APLICADA', label: 'Aplicadas' },
];

export function NovedadesPage({ onNavegar }) {
  const {
    crear: puedeCrear,
    editar: puedeEditar,
    eliminar: puedeEliminar,
    aprobar: puedeAprobar,
  } = useAccionesPermitidas('conceptos-novedades');
  const { notificar } = useNotificacion();
  const { empresa } = useAuth();
  const {
    novedades,
    loading,
    error,
    cargarNovedades,
    agregarNovedad,
    actualizarNovedad,
    cambiarEstadoNovedad,
    eliminarNovedad,
  } = useNovedades();
  const { contratos, cargarContratos } = useContratos({ empresaId: empresa?.id });
  const { conceptos, cargarConceptos } = useConceptos(empresa?.id);
  const { periodos, cargarPeriodos } = usePeriodos(empresa?.id);
  const [filtroEstado, setFiltroEstado] = useState('');
  const [modal, setModal] = useState({ abierto: false, registro: null });
  const [confirmacion, setConfirmacion] = useState(null);

  useEffect(() => {
    cargarContratos();
    cargarConceptos();
    cargarPeriodos();
    cargarNovedades();
  }, [cargarContratos, cargarConceptos, cargarPeriodos, cargarNovedades]);

  const registros = useMemo(() => {
    if (!filtroEstado) return novedades;
    return novedades.filter((novedad) => novedad.estado === filtroEstado);
  }, [filtroEstado, novedades]);

  const tabla = useTablaControles(registros, {
    campos: ['persona_id', 'concepto_id', 'periodo_id', 'observacion', 'estado'],
  });

  function abrirNuevo() {
    setModal({ abierto: true, registro: null });
  }

  function abrirEditar(registro) {
    setModal({ abierto: true, registro });
  }

  function cerrarModal() {
    setModal({ abierto: false, registro: null });
  }

  async function guardar(datos) {
    try {
      if (modal.registro) {
        await actualizarNovedad(modal.registro.id, datos);
        notificar({
          tipo: 'exito',
          titulo: 'Novedad actualizada',
          mensaje: 'Los cambios se guardaron en la base de datos.',
        });
      } else {
        await agregarNovedad(datos);
        notificar({
          tipo: 'exito',
          titulo: 'Novedad registrada',
          mensaje: 'La novedad quedó en estado PENDIENTE.',
        });
      }
      cerrarModal();
    } catch (err) {
      notificar({
        tipo: 'error',
        titulo: 'No se pudo guardar',
        mensaje: err.message || 'Intenta nuevamente.',
      });
    }
  }

  async function cambiarEstado(registro, estado) {
    try {
      await cambiarEstadoNovedad(registro.id, estado);
      notificar({
        tipo: 'exito',
        titulo: `Novedad ${estado.toLowerCase()}`,
        mensaje: 'El estado se actualizó correctamente.',
      });
    } catch (err) {
      notificar({
        tipo: 'error',
        titulo: 'No se pudo cambiar el estado',
        mensaje: err.message || 'Intenta nuevamente.',
      });
    }
  }

  async function confirmarEliminacion() {
    try {
      await eliminarNovedad(confirmacion.id);
      notificar({
        tipo: 'exito',
        titulo: 'Novedad eliminada',
        mensaje: 'El registro se eliminó de la base de datos.',
      });
    } catch (err) {
      notificar({
        tipo: 'error',
        titulo: 'No se pudo eliminar',
        mensaje: err.message || 'Intenta nuevamente.',
      });
    } finally {
      setConfirmacion(null);
    }
  }

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo="Novedades de nómina"
        descripcion="Registra y aprueba novedades salariales asociadas a conceptos y períodos."
        breadcrumbs={[
          {
            label: 'Conceptos',
            onClick: onNavegar ? () => onNavegar('/conceptos') : undefined,
          },
          { label: 'Novedades' },
        ]}
        badge={{ etiqueta: 'Base de datos', variante: 'success' }}
        actions={
          puedeCrear ? (
            <Button iconLeft="plus" onClick={abrirNuevo}>
              Nueva novedad
            </Button>
          ) : undefined
        }
      />

      <Toolbar
        search={
          <SearchInput
            value={tabla.busqueda}
            onValueChange={tabla.setBusqueda}
            placeholder="Buscar por persona, concepto u observación"
            ariaLabel="Buscar novedades"
          />
        }
        filters={
          <Select
            size="sm"
            value={filtroEstado}
            onChange={(evento) => setFiltroEstado(evento.target.value)}
            options={FILTROS_ESTADO}
            placeholder="Todos los estados"
            aria-label="Filtrar novedades por estado"
          />
        }
      />

      <div className={styles.contenido}>
        <TablaNovedades
          filas={tabla.filasVisibles}
          personas={contratos}
          conceptos={conceptos}
          periodos={periodos}
          loading={loading}
          error={error}
          onRetry={cargarNovedades}
          onEditar={puedeEditar ? abrirEditar : undefined}
          onEliminar={puedeEliminar ? setConfirmacion : undefined}
          onAprobar={puedeAprobar ? (registro) => cambiarEstado(registro, 'APROBADA') : undefined}
          onRechazar={puedeAprobar ? (registro) => cambiarEstado(registro, 'RECHAZADA') : undefined}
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
        titulo={modal.registro ? 'Editar novedad' : 'Nueva novedad'}
        descripcion="Los datos se guardan directamente en la base de datos."
        size="lg"
      >
        <div className={styles.formulario}>
          <NovedadForm
            key={modal.registro?.id ?? 'nueva'}
            initialData={modal.registro ?? undefined}
            contratos={contratos}
            conceptos={conceptos}
            periodos={periodos}
            onSubmit={guardar}
            onCancel={cerrarModal}
            submitLabel={modal.registro ? 'Guardar cambios' : 'Registrar novedad'}
          />
        </div>
      </Modal>

      <ConfirmDialog
        abierto={puedeEliminar && Boolean(confirmacion)}
        titulo="¿Eliminar novedad?"
        mensaje="La novedad se eliminará de la base de datos."
        textoConfirmar="Eliminar"
        variante="peligro"
        onConfirmar={confirmarEliminacion}
        onCancelar={() => setConfirmacion(null)}
      />
    </div>
  );
}

export default NovedadesPage;
