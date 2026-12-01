import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, PageHeader } from '../../components/common/index.js';
import { useAccionesPermitidas } from '../../hooks/auth-rbac/useAccionesPermitidas.js';
import { peticionApi } from '../../services/api.js';
import styles from './SolicitudesCuentaPage.module.css';

function consultarSolicitudes() {
  return peticionApi('/seguridad/solicitudes-cuenta');
}

function fechaLegible(fecha) {
  return new Intl.DateTimeFormat('es', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(fecha));
}

export function SolicitudesCuentaPage({ onNavegar }) {
  const { aprobar: puedeAprobar, rechazar: puedeRechazar } =
    useAccionesPermitidas('seguridad-solicitudes-cuenta');
  const [solicitudes, setSolicitudes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [procesandoId, setProcesandoId] = useState(null);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const cargarSolicitudes = useCallback(async () => {
    setError('');
    try {
      const resultado = await consultarSolicitudes();
      if (!resultado.ok) {
        setError(resultado.message);
        return;
      }
      setSolicitudes(Array.isArray(resultado.data) ? resultado.data : []);
    } catch {
      setError('No fue posible cargar las solicitudes. Inténtalo nuevamente.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    let vigente = true;
    consultarSolicitudes()
      .then((resultado) => {
        if (!vigente) return;
        if (!resultado.ok) {
          setError(resultado.message);
          return;
        }
        setSolicitudes(Array.isArray(resultado.data) ? resultado.data : []);
      })
      .catch(() => {
        if (vigente) {
          setError('No fue posible cargar las solicitudes. Inténtalo nuevamente.');
        }
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });

    return () => {
      vigente = false;
    };
  }, []);

  async function revisar(solicitud, decision) {
    if (
      decision === 'rechazar' &&
      !window.confirm(`¿Rechazar la solicitud de ${solicitud.username}?`)
    ) {
      return;
    }

    setProcesandoId(solicitud.id);
    setError('');
    setMensaje('');
    try {
      const resultado = await peticionApi(
        `/seguridad/solicitudes-cuenta/${solicitud.id}/${decision}`,
        { method: 'PATCH', body: JSON.stringify({}) }
      );
      if (!resultado.ok) {
        setError(resultado.message);
        return;
      }
      setMensaje(resultado.message);
      await cargarSolicitudes();
    } catch {
      setError('No fue posible actualizar la solicitud. Inténtalo nuevamente.');
    } finally {
      setProcesandoId(null);
    }
  }

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo="Solicitudes de cuenta"
        descripcion="Verifica las solicitudes y aprueba únicamente a personas activas registradas en esta empresa."
        breadcrumbs={[
          {
            label: 'RR. HH.',
            onClick: onNavegar ? () => onNavegar('/rrhh') : undefined,
          },
          { label: 'Solicitudes de cuenta' },
        ]}
      />

      {error && (
        <>
          <Alert
            variant="error"
            titulo="No se pudo completar la operación"
            descripcion={error}
          />
          <Button
            variant="secondary"
            disabled={Boolean(procesandoId)}
            onClick={() => {
              setCargando(true);
              cargarSolicitudes();
            }}
          >
            Reintentar
          </Button>
        </>
      )}
      {mensaje && <Alert variant="success" descripcion={mensaje} />}

      {cargando ? (
        <p className={styles.estado}>Cargando solicitudes…</p>
      ) : solicitudes.length === 0 ? (
        <p className={styles.estado}>No hay solicitudes pendientes.</p>
      ) : (
        <div className={styles.lista}>
          {solicitudes.map((solicitud) => (
            <article key={solicitud.id} className={styles.solicitud}>
              <div className={styles.detalle}>
                <h2>
                  {[solicitud.primer_nombre, solicitud.primer_apellido]
                    .filter(Boolean)
                    .join(' ')}
                </h2>
                <p>
                  Usuario: <strong>{solicitud.username}</strong>
                  {' · '}Cédula: {solicitud.cedula}
                </p>
                <p>Correo: {solicitud.email}</p>
                <small>Solicitada: {fechaLegible(solicitud.creado_en)}</small>
              </div>
              <div className={styles.acciones}>
                {puedeAprobar && (
                  <Button
                    variant="primary"
                    disabled={Boolean(procesandoId)}
                    loading={procesandoId === solicitud.id}
                    onClick={() => revisar(solicitud, 'aprobar')}
                  >
                    Aprobar
                  </Button>
                )}
                {puedeRechazar && (
                  <Button
                    variant="danger"
                    disabled={Boolean(procesandoId)}
                    onClick={() => revisar(solicitud, 'rechazar')}
                  >
                    Rechazar
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default SolicitudesCuentaPage;
