import { useCallback, useEffect, useRef, useState } from 'react';
import { ReciboDetalle } from '../../components/nomina-recibos/ReciboDetalle/index.js';
import { TablaCuotas } from '../../components/prestamos/TablaCuotas/index.js';
import {
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  Modal,
  PageHeader,
  PageSection,
  StatusBadge,
} from '../../components/common/index.js';
import { useAuth } from '../../hooks/auth-rbac/useAuth.js';
import { api } from '../../services/api.js';
import { formatFecha, formatMoneda } from '../../utils/formatters.js';
import { etiquetaPeriodo, nombreEmpleado } from '../../components/nomina-recibos/nominaRecibos.helpers.js';
import styles from './MisPage.module.css';

function useConsulta(url, enabled = true) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const solicitud = useRef(0);

  const cargar = useCallback(async () => {
    const idSolicitud = ++solicitud.current;
    if (!enabled || !url) {
      setData(null);
      setError(null);
      setLoading(false);
      return null;
    }

    setData(null);
    setLoading(true);
    setError(null);
    try {
      const resultado = await api.get(url);
      if (solicitud.current !== idSolicitud) return null;
      if (!resultado.ok) {
        setData(null);
        setError(resultado.message || 'No fue posible cargar la información.');
        return null;
      }
      setData(resultado.data);
      return resultado.data;
    } catch (consultaError) {
      if (solicitud.current !== idSolicitud) return null;
      setData(null);
      setError(consultaError.message || 'Error de conexión con el servidor.');
      return null;
    } finally {
      if (solicitud.current === idSolicitud) setLoading(false);
    }
  }, [enabled, url]);

  useEffect(() => {
    let activo = true;
    Promise.resolve().then(() => {
      if (activo) cargar();
    });
    return () => {
      activo = false;
      solicitud.current += 1;
    };
  }, [cargar]);

  return { data, loading, error, cargar };
}

function nombreCargo(contrato) {
  return contrato?.cargo?.nombre ?? contrato?.cargo_nombre ?? 'No indicado';
}

export function MiInicioPage({ onNavegar }) {
  const enlaces = [
    { ruta: '/mis/recibos', titulo: 'Mis recibos', descripcion: 'Consulta, imprime o guarda tus comprobantes de pago.' },
    { ruta: '/mis/contrato', titulo: 'Mi contrato', descripcion: 'Revisa tu contrato y las condiciones laborales vigentes.' },
    { ruta: '/mis/prestamos', titulo: 'Mis préstamos', descripcion: 'Consulta el estado de tus préstamos y cuotas.' },
    { ruta: '/mi-perfil', titulo: 'Mi perfil', descripcion: 'Consulta los datos asociados a tu usuario.' },
  ];

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo="Autoservicio"
        descripcion="Consulta de forma segura la información vinculada a tu usuario."
      />
      <PageSection titulo="Tus servicios" descripcion="Solo puedes consultar tus propios datos.">
        <div className={styles.rejilla}>
          {enlaces.map((enlace) => (
            <button
              key={enlace.ruta}
              type="button"
              className={styles.enlace}
              onClick={() => onNavegar?.(enlace.ruta)}
            >
              <strong>{enlace.titulo}</strong>
              <span>{enlace.descripcion}</span>
            </button>
          ))}
        </div>
      </PageSection>
    </div>
  );
}

export function MiContratoPage({ onNavegar }) {
  const { empresa } = useAuth();
  const { data: contrato, loading, error, cargar } = useConsulta('/mis/contrato');

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo="Mi contrato"
        descripcion="Información del contrato asociado a tu persona."
        breadcrumbs={[
          { label: 'Autoservicio', onClick: () => onNavegar?.('/mis') },
          { label: 'Mi contrato' },
        ]}
      />
      {loading ? (
        <p role="status">Cargando contrato...</p>
      ) : error ? (
        <ErrorState error={error} onRetry={cargar} />
      ) : contrato ? (
        <PageSection titulo={nombreCargo(contrato)} descripcion="Datos laborales vigentes">
          <dl className={styles.detalle}>
            <div><dt>Persona</dt><dd>{nombreEmpleado(contrato.persona)}</dd></div>
            <div><dt>Estado</dt><dd><StatusBadge estado={contrato.estado ?? 'VIGENTE'} size="sm" /></dd></div>
            <div><dt>Fecha de inicio</dt><dd>{formatFecha(contrato.fecha_inicio)}</dd></div>
            <div><dt>Fecha de fin</dt><dd>{contrato.fecha_fin ? formatFecha(contrato.fecha_fin) : 'Sin fecha de finalización'}</dd></div>
            <div><dt>Tipo de pago</dt><dd>{contrato.tipo_pago === 'POR_HORA' ? 'Por hora' : 'Salario fijo'}</dd></div>
            <div><dt>Frecuencia</dt><dd>{contrato.frecuencia_pago ?? 'No indicada'}</dd></div>
            <div><dt>Salario vigente</dt><dd>{formatMoneda(contrato.salario_vigente ?? contrato.salario_base, empresa?.monedaCodigo ?? 'VES')}</dd></div>
          </dl>
        </PageSection>
      ) : (
        <EmptyState title="Sin contrato" message="No hay un contrato asociado a tu usuario." image={false} />
      )}
    </div>
  );
}

export function MisRecibosPage({ onNavegar }) {
  const { empresa } = useAuth();
  const { data: recibos, loading, error, cargar } = useConsulta('/mis/recibos');
  const [reciboActivo, setReciboActivo] = useState(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [errorDetalle, setErrorDetalle] = useState(null);
  const solicitudDetalle = useRef(0);

  async function verRecibo(recibo) {
    const idSolicitud = ++solicitudDetalle.current;
    setReciboActivo(null);
    setErrorDetalle(null);
    setCargandoDetalle(true);
    try {
      const resultado = await api.get(`/mis/recibos/${recibo.id}`);
      if (solicitudDetalle.current !== idSolicitud) return;
      if (!resultado.ok) {
        setErrorDetalle(resultado.message || 'No fue posible cargar el recibo.');
        return;
      }
      setReciboActivo(resultado.data);
    } catch (consultaError) {
      if (solicitudDetalle.current === idSolicitud) {
        setErrorDetalle(consultaError.message || 'Error de conexión al cargar el recibo.');
      }
    } finally {
      if (solicitudDetalle.current === idSolicitud) setCargandoDetalle(false);
    }
  }

  const columnas = [
    {
      key: 'periodo_id',
      header: 'Período',
      render: (valor, recibo) => etiquetaPeriodo(recibo.periodo ?? recibo),
    },
    {
      key: 'neto_pagar',
      header: 'Neto pagado',
      align: 'right',
      render: (valor, recibo) => formatMoneda(
        valor ?? recibo.neto,
        empresa?.monedaCodigo ?? 'VES'
      ),
    },
    {
      key: 'fecha_pago',
      header: 'Fecha de pago',
      render: (valor) => formatFecha(valor),
    },
    {
      key: 'estado',
      header: 'Estado',
      render: (valor) => <StatusBadge estado={valor ?? 'PENDIENTE'} size="sm" />,
    },
  ];

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo="Mis recibos"
        descripcion="Consulta tus comprobantes y guarda una copia imprimible o PDF."
        breadcrumbs={[
          { label: 'Autoservicio', onClick: () => onNavegar?.('/mis') },
          { label: 'Mis recibos' },
        ]}
      />
      {error ? (
        <ErrorState error={error} onRetry={cargar} />
      ) : (
        <DataTable
          datos={Array.isArray(recibos) ? recibos : []}
          columnas={columnas}
          loading={loading}
          error={null}
          onRetry={cargar}
          rowActions={(recibo) => [{
            id: `ver-${recibo.id}`,
            label: 'Ver recibo',
            icon: 'eye',
            onClick: () => verRecibo(recibo),
          }]}
          emptyTitle="Sin recibos"
          emptyMessage="Todavía no tienes recibos de pago disponibles."
          ariaLabel="Mis recibos de pago"
        />
      )}
      <Modal
        abierto={cargandoDetalle || Boolean(reciboActivo) || Boolean(errorDetalle)}
        onClose={() => {
          solicitudDetalle.current += 1;
          setCargandoDetalle(false);
          setReciboActivo(null);
          setErrorDetalle(null);
        }}
        titulo="Detalle del recibo"
        descripcion="Documento de pago personal."
        size="lg"
      >
        {cargandoDetalle ? (
          <p role="status">Cargando recibo...</p>
        ) : errorDetalle ? (
          <p className={styles.error} role="alert">{errorDetalle}</p>
        ) : reciboActivo ? (
          <ReciboDetalle
            recibo={reciboActivo}
            empresa={empresa}
            periodo={reciboActivo.periodo}
            moneda={empresa?.monedaCodigo ?? 'VES'}
          />
        ) : null}
      </Modal>
    </div>
  );
}

export function MisPrestamosPage({ onNavegar }) {
  const { empresa } = useAuth();
  const { data: prestamos, loading, error, cargar } = useConsulta('/mis/prestamos');
  const [prestamoSeleccionado, setPrestamoSeleccionado] = useState(null);
  const endpointCuotas = prestamoSeleccionado
    ? `/mis/prestamos/${prestamoSeleccionado}/cuotas`
    : null;
  const {
    data: cuotas,
    loading: cargandoCuotas,
    error: errorCuotas,
    cargar: cargarCuotas,
  } = useConsulta(endpointCuotas, Boolean(endpointCuotas));

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo="Mis préstamos"
        descripcion="Consulta tus préstamos y el calendario de cuotas."
        breadcrumbs={[
          { label: 'Autoservicio', onClick: () => onNavegar?.('/mis') },
          { label: 'Mis préstamos' },
        ]}
      />
      {loading ? (
        <p role="status">Cargando préstamos...</p>
      ) : error ? (
        <ErrorState error={error} onRetry={cargar} />
      ) : !Array.isArray(prestamos) || prestamos.length === 0 ? (
        <EmptyState title="Sin préstamos" message="No tienes préstamos registrados." image={false} />
      ) : (
        <div className={styles.prestamos}>
          {prestamos.map((prestamo) => {
            const seleccionado = String(prestamoSeleccionado) === String(prestamo.id);
            return (
              <article className={styles.prestamo} key={prestamo.id}>
                <div className={styles.prestamoEncabezado}>
                  <div>
                    <h3>Préstamo {prestamo.numero ?? `#${String(prestamo.id).slice(0, 8)}`}</h3>
                    <span className={styles.secundario}>Inicio: {formatFecha(prestamo.fecha_inicio_descuento)}</span>
                  </div>
                  <StatusBadge estado={prestamo.estado ?? 'SOLICITADO'} size="sm" />
                </div>
                <dl className={styles.detalle}>
                  <div><dt>Monto</dt><dd>{formatMoneda(prestamo.monto_aprobado ?? prestamo.monto_total, empresa?.monedaCodigo ?? 'VES')}</dd></div>
                  <div><dt>Saldo pendiente</dt><dd>{formatMoneda(prestamo.saldo_pendiente, empresa?.monedaCodigo ?? 'VES')}</dd></div>
                  <div><dt>Número de cuotas</dt><dd>{prestamo.nro_cuotas ?? '—'}</dd></div>
                </dl>
                <div className={styles.acciones}>
                  <Button
                    variant="secondary"
                    onClick={() => setPrestamoSeleccionado(seleccionado ? null : prestamo.id)}
                  >
                    {seleccionado ? 'Ocultar cuotas' : 'Ver cuotas'}
                  </Button>
                </div>
                {seleccionado && (
                  errorCuotas ? (
                    <ErrorState error={errorCuotas} onRetry={cargarCuotas} />
                  ) : (
                    <TablaCuotas
                      filas={Array.isArray(cuotas) ? cuotas : []}
                      moneda={empresa?.monedaCodigo ?? 'VES'}
                      loading={cargandoCuotas}
                      error={null}
                      onRetry={cargarCuotas}
                    />
                  )
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
