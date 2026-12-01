import { useEffect, useMemo, useState } from 'react';
import { AfiliacionLeyForm } from '../../components/conceptos-novedades-ley/AfiliacionLeyForm/index.js';
import { ParametroAporteForm } from '../../components/conceptos-novedades-ley/ParametroAporteForm/index.js';
import { TablaAfiliaciones } from '../../components/conceptos-novedades-ley/TablaAfiliaciones/index.js';
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  StatusBadge,
  Tabs,
  Toolbar,
} from '../../components/common/index.js';
import { useAccionesPermitidas } from '../../hooks/auth-rbac/useAccionesPermitidas.js';
import { useAuth } from '../../hooks/auth-rbac/useAuth.js';
import { useAportesLey } from '../../hooks/conceptos-novedades-ley/useAportesLey.js';
import { useContratos } from '../../hooks/rrhh-contratos/useContratos.js';
import { useNotificacion } from '../../hooks/ui/useNotificacion.js';
import { useTablaControles } from '../../hooks/ui/useTablaControles.js';
import { formatFecha } from '../../utils/formatters.js';
import styles from './AportesLeyPage.module.css';

const PESTANAS = [
  { id: 'tipos', label: 'Tipos de aporte', icon: 'shield' },
  { id: 'parametros', label: 'Parámetros vigentes', icon: 'settings' },
  { id: 'afiliaciones', label: 'Afiliaciones', icon: 'users' },
];

export function AportesLeyPage({ onNavegar }) {
  const {
    crearAfiliacion: puedeCrearAfiliacion,
    editarAfiliacion: puedeEditarAfiliacion,
    eliminarAfiliacion: puedeEliminarAfiliacion,
    crearParametro: puedeCrearParametro,
    editarParametro: puedeEditarParametro,
  } = useAccionesPermitidas('conceptos-aportes-ley');
  const { notificar } = useNotificacion();
  const { empresa } = useAuth();
  const {
    tiposAporte,
    parametros,
    afiliaciones,
    cargando,
    error,
    cargarTodo,
    crearParametro,
    actualizarParametro,
    crearAfiliacion,
    actualizarAfiliacion,
    eliminarAfiliacion,
  } = useAportesLey(empresa?.id);
  const { contratos, cargarContratos } = useContratos({ empresaId: empresa?.id });
  const [pestana, setPestana] = useState('tipos');
  const [modal, setModal] = useState({ abierto: false, tipo: null, registro: null });
  const [confirmacion, setConfirmacion] = useState(null);

  useEffect(() => {
    cargarTodo();
    cargarContratos();
  }, [cargarTodo, cargarContratos]);

  const esAfiliaciones = pestana === 'afiliaciones';
  const esParametros = pestana === 'parametros';

  const filas = useMemo(() => {
    if (esAfiliaciones) return afiliaciones;
    if (esParametros) return parametros;
    return tiposAporte;
  }, [afiliaciones, parametros, tiposAporte, esAfiliaciones, esParametros]);

  const tabla = useTablaControles(filas, {
    campos: esAfiliaciones
      ? ['nro_afiliacion', 'persona_id', 'tipo_aporte_id', 'estado']
      : esParametros
        ? ['tipo', 'vigente_desde', 'porcentaje_empleado', 'porcentaje_patronal']
        : ['codigo', 'nombre', 'activo'],
  });

  function cambiarPestana(id) {
    setPestana(id);
    tabla.setPagina(1);
    tabla.setBusqueda('');
  }

  function abrirNuevo(tipo) {
    setModal({ abierto: true, tipo, registro: null });
  }

  function abrirEditar(tipo, registro) {
    setModal({ abierto: true, tipo, registro });
  }

  function cerrarModal() {
    setModal({ abierto: false, tipo: null, registro: null });
  }

  async function guardar(datos) {
    try {
      if (modal.tipo === 'parametro') {
        if (modal.registro) {
          await actualizarParametro(modal.registro.id, datos);
        } else {
          await crearParametro(datos);
        }
      } else if (modal.registro) {
        await actualizarAfiliacion(modal.registro.id, datos);
      } else {
        await crearAfiliacion(datos);
      }

      notificar({
        tipo: 'exito',
        titulo: modal.registro ? 'Registro actualizado' : 'Registro creado',
        mensaje: 'Los datos se guardaron en la base de datos.',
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

  async function confirmarEliminacion() {
    try {
      await eliminarAfiliacion(confirmacion.id);
      notificar({
        tipo: 'exito',
        titulo: 'Afiliación eliminada',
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

  const columnasCatalogo = esParametros
    ? [
        {
          key: 'tipo',
          header: 'Aporte',
          sortable: true,
          render: (valor, registro) => (
            <div>
              <strong>{valor ?? '—'}</strong>
              {registro.es_global && (
                <Badge variant="neutral" size="sm">
                  Global
                </Badge>
              )}
            </div>
          ),
        },
        {
          key: 'vigente_desde',
          header: 'Vigente desde',
          sortable: true,
          render: (valor) => formatFecha(valor),
        },
        {
          key: 'vigente_hasta',
          header: 'Vigente hasta',
          sortable: true,
          render: (valor) => formatFecha(valor),
        },
        {
          key: 'porcentaje_empleado',
          header: 'Empleado',
          align: 'right',
          sortable: true,
          render: (valor) => `${valor ?? 0}%`,
        },
        {
          key: 'porcentaje_patronal',
          header: 'Patronal',
          align: 'right',
          sortable: true,
          render: (valor) => `${valor ?? 0}%`,
        },
        {
          key: 'activo',
          header: 'Estado',
          sortable: true,
          render: (valor) => (
            <StatusBadge estado={valor ? 'ACTIVO' : 'BAJA'} size="sm" />
          ),
        },
      ]
    : [
        {
          key: 'codigo',
          header: 'Código',
          sortable: true,
          render: (valor) => (
            <Badge variant="accent" size="sm">
              {valor ?? '—'}
            </Badge>
          ),
        },
        {
          key: 'nombre',
          header: 'Nombre',
          sortable: true,
        },
        {
          key: 'activo',
          header: 'Estado',
          sortable: true,
          render: (valor) => (
            <StatusBadge estado={valor ? 'ACTIVO' : 'BAJA'} size="sm" />
          ),
        },
      ];

  const accionesCatalogo = esParametros
    ? (fila) =>
        [
          !fila.es_global && puedeEditarParametro && {
            id: `editar-${fila.id}`,
            label: 'Editar',
            icon: 'edit',
            onClick: () => abrirEditar('parametro', fila),
          },
        ].filter(Boolean)
    : undefined;

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo="Aportes y Afiliaciones de Ley"
        descripcion="Administra tipos de aporte, parámetros vigentes y afiliaciones de ley del personal."
        breadcrumbs={[
          {
            label: 'Conceptos',
            onClick: onNavegar ? () => onNavegar('/conceptos') : undefined,
          },
          { label: 'Aportes y afiliaciones de ley' },
        ]}
        badge={{ etiqueta: 'Base de datos', variante: 'success' }}
        actions={
          esAfiliaciones && puedeCrearAfiliacion ? (
            <Button iconLeft="plus" onClick={() => abrirNuevo('afiliacion')}>
              Nueva afiliación
            </Button>
          ) : esParametros && puedeCrearParametro ? (
            <Button iconLeft="plus" onClick={() => abrirNuevo('parametro')}>
              Nuevo parámetro
            </Button>
          ) : undefined
        }
      />

      <Tabs
        tabs={PESTANAS.map((tab) => ({
          ...tab,
          badge:
            tab.id === 'afiliaciones'
              ? afiliaciones.length
              : tab.id === 'parametros'
                ? parametros.length
                : tiposAporte.length,
        }))}
        activeId={pestana}
        onChange={cambiarPestana}
        ariaLabel="Secciones de aportes de ley"
        className={styles.pestanas}
      />

      <Toolbar
        search={
          <SearchInput
            value={tabla.busqueda}
            onValueChange={tabla.setBusqueda}
            placeholder={
              esAfiliaciones
                ? 'Buscar por persona, número o estado'
                : 'Buscar por código, nombre o porcentaje'
            }
            ariaLabel="Buscar registros de aportes"
          />
        }
      />

      <div className={styles.contenido}>
        {esAfiliaciones ? (
          <TablaAfiliaciones
            filas={tabla.filasVisibles}
            contratos={contratos}
            tiposAporte={tiposAporte}
            loading={cargando}
            error={error}
            onRetry={cargarTodo}
            onEditar={puedeEditarAfiliacion
              ? (registro) => abrirEditar('afiliacion', registro)
              : undefined}
            onEliminar={puedeEliminarAfiliacion ? setConfirmacion : undefined}
            orden={{ key: tabla.orden.campo, dir: tabla.orden.direccion }}
            onSort={({ key }) => tabla.cambiarOrden(key)}
          />
        ) : (
          <DataTable
            datos={tabla.filasVisibles}
            columnas={columnasCatalogo}
            loading={cargando}
            error={error}
            onRetry={cargarTodo}
            rowActions={accionesCatalogo}
            orden={{ key: tabla.orden.campo, dir: tabla.orden.direccion }}
            onSort={({ key }) => tabla.cambiarOrden(key)}
            emptyTitle="Sin registros"
            emptyMessage="No hay datos disponibles en esta sección."
            ariaLabel="Listado de aportes de ley"
          />
        )}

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
        titulo={
          modal.tipo === 'parametro'
            ? modal.registro
              ? 'Editar parámetro'
              : 'Nuevo parámetro'
            : modal.registro
              ? 'Editar afiliación'
              : 'Nueva afiliación'
        }
        descripcion="Los datos se guardan directamente en la base de datos."
        size="lg"
      >
        <div className={styles.formulario}>
          {modal.tipo === 'parametro' ? (
            <ParametroAporteForm
              key={modal.registro?.id ?? 'nuevo'}
              initialData={modal.registro ?? undefined}
              tiposAporte={tiposAporte}
              onSubmit={guardar}
              onCancel={cerrarModal}
              submitLabel={modal.registro ? 'Guardar cambios' : 'Crear parámetro'}
            />
          ) : (
            <AfiliacionLeyForm
              key={modal.registro?.id ?? 'nueva'}
              initialData={modal.registro ?? undefined}
              contratos={contratos}
              tiposAporte={tiposAporte}
              onSubmit={guardar}
              onCancel={cerrarModal}
              submitLabel={modal.registro ? 'Guardar cambios' : 'Registrar afiliación'}
            />
          )}
        </div>
      </Modal>

      <ConfirmDialog
        abierto={puedeEliminarAfiliacion && Boolean(confirmacion)}
        titulo="¿Eliminar afiliación?"
        mensaje="La afiliación se eliminará de la base de datos."
        textoConfirmar="Eliminar"
        variante="peligro"
        onConfirmar={confirmarEliminacion}
        onCancelar={() => setConfirmacion(null)}
      />
    </div>
  );
}

export default AportesLeyPage;
