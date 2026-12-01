import { useEffect, useMemo, useState } from 'react';
import { ResumenPrestamo } from '../../components/prestamos/ResumenPrestamo/index.js';
import { TablaCuotas } from '../../components/prestamos/TablaCuotas/index.js';
import {
  Button,
  ConfirmDialog,
  DateInput,
  FormField,
  Input,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  SummaryBar,
  Toolbar,
} from '../../components/common/index.js';
import { useAccionesPermitidas } from '../../hooks/auth-rbac/useAccionesPermitidas.js';
import { useAuth } from '../../hooks/auth-rbac/useAuth.js';
import { useCuotasPrestamo } from '../../hooks/prestamos/useCuotasPrestamo.js';
import { usePrestamos } from '../../hooks/prestamos/usePrestamos.js';
import { useNotificacion } from '../../hooks/ui/useNotificacion.js';
import { useTablaControles } from '../../hooks/ui/useTablaControles.js';
import { crearModeloCuotasPrestamoPage } from './cuotasPrestamoPage.model.js';
import styles from './CuotasPrestamoPage.module.css';

const FILTROS_ESTADO = [
  { value: 'PENDIENTE', label: 'Pendientes' },
  { value: 'DESCONTADA', label: 'Descontadas' },
  { value: 'CONDONADA', label: 'Condonadas' },
];

export function CuotasPrestamoPage({ onNavegar }) {
  const {
    editar: puedeEditar,
    descontar: puedeDescontar,
    condonar: puedeCondonar,
  } = useAccionesPermitidas('prestamos-cuotas');
  const { notificar } = useNotificacion();
  const { empresa } = useAuth();
  const { prestamos, loading: cargandoPrestamos, error: errorPrestamos, cargarPrestamos } =
    usePrestamos(empresa?.id);
  const { cuotas, loading: cargandoCuotas, error: errorCuotas, cargarCuotas, actualizarCuota } =
    useCuotasPrestamo(empresa?.id);
  const [prestamoId, setPrestamoId] = useState(() =>
    sessionStorage.getItem('prestamoActivoId')
  );
  const [filtroEstado, setFiltroEstado] = useState('');
  const [cuotaEditada, setCuotaEditada] = useState(null);
  const [confirmacion, setConfirmacion] = useState(null);

  useEffect(() => {
    cargarPrestamos();
  }, [cargarPrestamos]);

  const prestamoActivo = useMemo(
    () =>
      prestamos.find((item) => String(item.id) === String(prestamoId)) ??
      prestamos[0] ??
      null,
    [prestamos, prestamoId]
  );
  const prestamoIdValido = prestamoActivo ? String(prestamoActivo.id) : '';

  useEffect(() => {
    if (prestamoIdValido) cargarCuotas(prestamoIdValido);
  }, [prestamoIdValido, cargarCuotas]);

  const modelo = useMemo(
    () => crearModeloCuotasPrestamoPage(cuotas),
    [cuotas]
  );

  const registros = useMemo(() => {
    if (!filtroEstado) return modelo.cuotas;
    return modelo.cuotas.filter((cuota) => cuota.estado === filtroEstado);
  }, [filtroEstado, modelo.cuotas]);

  const tabla = useTablaControles(registros, {
    campos: ['nro_cuota', 'fecha_vencimiento', 'monto_cuota', 'estado'],
  });

  function cambiarPrestamo(id) {
    setPrestamoId(id);
    sessionStorage.setItem('prestamoActivoId', id);
    tabla.setPagina(1);
    tabla.setBusqueda('');
  }

  function abrirEditar(cuota) {
    setCuotaEditada({
      id: cuota.id,
      fecha_vencimiento: cuota.fecha_vencimiento ?? '',
      monto_cuota: cuota.monto_cuota ?? 0,
    });
  }

  function cerrarModal() {
    setCuotaEditada(null);
  }

  async function guardarCuota() {
    try {
      await actualizarCuota(
        cuotaEditada.id,
        {
          fecha_vencimiento: cuotaEditada.fecha_vencimiento,
          monto_cuota: Number(cuotaEditada.monto_cuota),
        },
        prestamoIdValido
      );
      notificar({
        tipo: 'exito',
        titulo: 'Cuota actualizada',
        mensaje: 'Los cambios se guardaron en la base de datos.',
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

  async function confirmarCondonacion() {
    try {
      await actualizarCuota(confirmacion.id, { estado: 'CONDONADA' }, prestamoIdValido);
      notificar({
        tipo: 'exito',
        titulo: 'Cuota condonada',
        mensaje: 'El estado se actualizó en la base de datos.',
      });
    } catch (err) {
      notificar({
        tipo: 'error',
        titulo: 'No se pudo condonar',
        mensaje: err.message || 'Intenta nuevamente.',
      });
    } finally {
      setConfirmacion(null);
    }
  }

  async function descontarCuota(cuota) {
    try {
      await actualizarCuota(
        cuota.id,
        { estado: 'DESCONTADA' },
        prestamoIdValido
      );
      notificar({
        tipo: 'success',
        titulo: 'Cuota descontada',
        mensaje: 'La cuota se marcó como descontada.',
      });
    } catch (err) {
      notificar({
        tipo: 'error',
        titulo: 'No se pudo actualizar',
        mensaje: err.message || 'Intenta nuevamente.',
      });
    }
  }

  const opcionesPrestamos = prestamos.map((prestamo) => ({
    value: String(prestamo.id),
    label: `Préstamo #${String(prestamo.id).slice(0, 8)} · ${prestamo.persona?.primer_nombre ?? ''} ${
      prestamo.persona?.primer_apellido ?? ''
    }`.trim(),
  }));

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo={modelo.titulo}
        descripcion="Genera y controla el cronograma de cuotas de cada préstamo."
        breadcrumbs={[
          {
            label: 'Préstamos',
            onClick: onNavegar ? () => onNavegar('/prestamos') : undefined,
          },
          { label: 'Cuotas' },
        ]}
        badge={{ etiqueta: 'Base de datos', variante: 'success' }}
      />

      <div className={styles.resumen}>
        <ResumenPrestamo
          prestamo={prestamoActivo ?? {}}
          cuotas={modelo.cuotas}
          loading={cargandoPrestamos || cargandoCuotas}
        />
        <SummaryBar
          titulo="Resumen del cronograma"
          items={[
            { label: 'Cuotas', value: modelo.cuotas.length },
            { label: 'Saldo pendiente', value: modelo.saldoPendiente, highlight: true },
          ]}
          moneda={prestamoActivo?.moneda_codigo ?? 'VES'}
        />
      </div>

      <Toolbar
        search={
          <SearchInput
            value={tabla.busqueda}
            onValueChange={tabla.setBusqueda}
            placeholder="Buscar por número, fecha o estado"
            ariaLabel="Buscar cuotas"
          />
        }
        filters={
          <>
            <Select
              size="sm"
              value={prestamoIdValido}
              onChange={(evento) => cambiarPrestamo(evento.target.value)}
              options={opcionesPrestamos}
              placeholder="Seleccione un préstamo"
              aria-label="Seleccionar préstamo"
            />
            <Select
              size="sm"
              value={filtroEstado}
              onChange={(evento) => setFiltroEstado(evento.target.value)}
              options={FILTROS_ESTADO}
              placeholder="Todos los estados"
              aria-label="Filtrar cuotas por estado"
            />
          </>
        }
      />

      <div className={styles.contenido}>
        <TablaCuotas
          filas={tabla.filasVisibles}
          moneda={prestamoActivo?.moneda_codigo ?? 'VES'}
          loading={cargandoCuotas}
          error={errorCuotas || errorPrestamos}
          onRetry={() => cargarCuotas(prestamoIdValido)}
          onEditar={puedeEditar ? abrirEditar : undefined}
          onDescontar={puedeDescontar ? descontarCuota : undefined}
          onCondonar={puedeCondonar ? setConfirmacion : undefined}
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
        abierto={Boolean(cuotaEditada)}
        onClose={cerrarModal}
        titulo="Editar cuota"
        descripcion="Los cambios se guardan directamente en la base de datos."
        size="sm"
      >
        {cuotaEditada && (
          <div className={styles.formulario}>
            <FormField label="Fecha de vencimiento">
              <DateInput
                name="fecha_vencimiento"
                value={cuotaEditada.fecha_vencimiento}
                onChange={(evento) =>
                  setCuotaEditada((actual) => ({
                    ...actual,
                    fecha_vencimiento: evento.target.value,
                  }))
                }
              />
            </FormField>
            <FormField label="Monto de la cuota">
              <Input
                name="monto_cuota"
                type="number"
                min="0.01"
                step="0.01"
                value={cuotaEditada.monto_cuota}
                onChange={(evento) =>
                  setCuotaEditada((actual) => ({
                    ...actual,
                    monto_cuota: evento.target.value,
                  }))
                }
              />
            </FormField>
            <div className={styles.acciones}>
              <Button variant="secondary" onClick={cerrarModal}>
                Cancelar
              </Button>
              <Button onClick={guardarCuota}>Guardar cambios</Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        abierto={puedeCondonar && Boolean(confirmacion)}
        titulo="¿Condonar cuota?"
        mensaje="La cuota se marcará como condonada en la base de datos."
        textoConfirmar="Condonar"
        variante="peligro"
        onConfirmar={confirmarCondonacion}
        onCancelar={() => setConfirmacion(null)}
      />
    </div>
  );
}

export default CuotasPrestamoPage;
