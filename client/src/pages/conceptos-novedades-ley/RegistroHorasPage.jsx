import { useEffect, useMemo, useState } from 'react';
import { HorasForm } from '../../components/conceptos-novedades-ley/HorasForm/index.js';
import { TablaHoras } from '../../components/conceptos-novedades-ley/TablaHoras/index.js';
import {
  Button,
  ConfirmDialog,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  StatCard,
  Toolbar,
} from '../../components/common/index.js';
import { useAccionesPermitidas } from '../../hooks/auth-rbac/useAccionesPermitidas.js';
import { useAuth } from '../../hooks/auth-rbac/useAuth.js';
import { useHoras } from '../../hooks/conceptos-novedades-ley/useHoras.js';
import { usePeriodos } from '../../hooks/nomina-recibos/usePeriodos.js';
import { useContratos } from '../../hooks/rrhh-contratos/useContratos.js';
import { useNotificacion } from '../../hooks/ui/useNotificacion.js';
import { useTablaControles } from '../../hooks/ui/useTablaControles.js';
import { formatNumero } from '../../utils/formatters.js';
import styles from './RegistroHorasPage.module.css';

const FILTROS_ESTADO = [
  { value: 'PENDIENTE', label: 'Pendientes' },
  { value: 'APROBADO', label: 'Aprobados' },
  { value: 'RECHAZADO', label: 'Rechazados' },
  { value: 'PROCESADO', label: 'Procesados' },
];

export function RegistroHorasPage({ onNavegar }) {
  const {
    crear: puedeCrear,
    editar: puedeEditar,
    eliminar: puedeEliminar,
    aprobar: puedeAprobar,
  } = useAccionesPermitidas('conceptos-horas');
  const { notificar } = useNotificacion();
  const { empresa } = useAuth();
  const {
    horas,
    loading,
    error,
    cargarHoras,
    registrarHora,
    actualizarHora,
    cambiarEstadoHora,
    eliminarHora,
  } = useHoras();
  const { contratos, cargarContratos } = useContratos({ empresaId: empresa?.id });
  const { periodos, cargarPeriodos } = usePeriodos(empresa?.id);
  const [filtroEstado, setFiltroEstado] = useState('');
  const [modal, setModal] = useState({ abierto: false, registro: null });
  const [confirmacion, setConfirmacion] = useState(null);

  useEffect(() => {
    cargarContratos();
    cargarPeriodos();
    cargarHoras();
  }, [cargarContratos, cargarPeriodos, cargarHoras]);

  const registros = useMemo(() => {
    if (!filtroEstado) return horas;
    return horas.filter((registro) => registro.estado === filtroEstado);
  }, [filtroEstado, horas]);

  const totales = useMemo(
    () => ({
      ORDINARIA: horas.reduce(
        (suma, registro) =>
          registro.tipo_hora === 'ORDINARIA'
            ? suma + Number(registro.horas ?? registro.cantidad ?? 0)
            : suma,
        0
      ),
      EXTRA: horas.reduce(
        (suma, registro) =>
          registro.tipo_hora === 'EXTRA'
            ? suma + Number(registro.horas ?? registro.cantidad ?? 0)
            : suma,
        0
      ),
      total: horas.reduce(
        (suma, registro) => suma + Number(registro.horas ?? registro.cantidad ?? 0),
        0
      ),
    }),
    [horas]
  );

  const tabla = useTablaControles(registros, {
    campos: ['persona_id', 'tipo_hora', 'descripcion', 'estado'],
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
        await actualizarHora(modal.registro.id, datos);
        notificar({
          tipo: 'exito',
          titulo: 'Registro actualizado',
          mensaje: 'Los cambios se guardaron en la base de datos.',
        });
      } else {
        await registrarHora(datos);
        notificar({
          tipo: 'exito',
          titulo: 'Horas registradas',
          mensaje: 'El registro quedó en estado PENDIENTE.',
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
      await cambiarEstadoHora(registro.id, estado);
      notificar({
        tipo: 'exito',
        titulo: `Registro ${estado.toLowerCase()}`,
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
      await eliminarHora(confirmacion.id);
      notificar({
        tipo: 'exito',
        titulo: 'Registro eliminado',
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
        titulo="Registro de horas"
        descripcion="Controla las jornadas ordinarias y extras antes de su procesamiento."
        breadcrumbs={[
          {
            label: 'Conceptos',
            onClick: onNavegar ? () => onNavegar('/conceptos') : undefined,
          },
          { label: 'Registro de horas' },
        ]}
        badge={{ etiqueta: 'Base de datos', variante: 'success' }}
        actions={puedeCrear ? (
          <Button iconLeft="plus" onClick={abrirNuevo}>
            Registrar horas
          </Button>
        ) : undefined}
      />

      <div className={styles.totales}>
        <StatCard
          titulo="Horas ordinarias"
          valor={formatNumero(totales.ORDINARIA, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
          icono="clock"
        />
        <StatCard
          titulo="Horas extras"
          valor={formatNumero(totales.EXTRA, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
          icono="calendar"
        />
        <StatCard
          titulo="Total de horas"
          valor={formatNumero(totales.total, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
          icono="dashboard"
        />
      </div>

      <Toolbar
        search={
          <SearchInput
            value={tabla.busqueda}
            onValueChange={tabla.setBusqueda}
            placeholder="Buscar por persona, tipo u observación"
            ariaLabel="Buscar registros de horas"
          />
        }
        filters={
          <Select
            size="sm"
            value={filtroEstado}
            onChange={(evento) => setFiltroEstado(evento.target.value)}
            options={FILTROS_ESTADO}
            placeholder="Todos los estados"
            aria-label="Filtrar horas por estado"
          />
        }
      />

      <div className={styles.contenido}>
        <TablaHoras
          filas={tabla.filasVisibles}
          personas={contratos}
          periodos={periodos}
          loading={loading}
          error={error}
          onRetry={cargarHoras}
          onEditar={puedeEditar ? abrirEditar : undefined}
          onEliminar={puedeEliminar ? setConfirmacion : undefined}
          onAprobar={puedeAprobar
            ? (registro) => cambiarEstado(registro, 'APROBADO')
            : undefined}
          onRechazar={puedeAprobar
            ? (registro) => cambiarEstado(registro, 'RECHAZADO')
            : undefined}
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
        titulo={modal.registro ? 'Editar registro de horas' : 'Registrar horas'}
        descripcion="Los datos se guardan directamente en la base de datos."
        size="lg"
      >
        <div className={styles.formulario}>
          <HorasForm
            key={modal.registro?.id ?? 'nueva'}
            initialData={modal.registro ?? undefined}
            contratos={contratos}
            periodos={periodos}
            onSubmit={guardar}
            onCancel={cerrarModal}
            submitLabel={modal.registro ? 'Guardar cambios' : 'Registrar horas'}
          />
        </div>
      </Modal>

      <ConfirmDialog
        abierto={puedeEliminar && Boolean(confirmacion)}
        titulo="¿Eliminar registro de horas?"
        mensaje="El registro se eliminará de la base de datos."
        textoConfirmar="Eliminar"
        variante="peligro"
        onConfirmar={confirmarEliminacion}
        onCancelar={() => setConfirmacion(null)}
      />
    </div>
  );
}

export default RegistroHorasPage;
