import { useEffect, useMemo, useState } from 'react';
import { PermisosTree } from '../../components/auth-rbac/PermisosTree/index.js';
import { Badge, Button, PageHeader, Switch } from '../../components/common/index.js';
import { useSeguridad } from '../../hooks/auth-rbac/useSeguridad.js';
import { useNotificacion } from '../../hooks/ui/useNotificacion.js';
import cx from '../../utils/cx.js';
import styles from './PermisosPage.module.css';

export function PermisosPage({ onNavegar }) {
  const { notificar } = useNotificacion();
  const { perfiles, opciones, loading, error, cargarPerfiles, cargarOpciones, cargarPermisos, guardarPermisos } = useSeguridad();
  const [perfilId, setPerfilId] = useState(null);
  const [seleccionados, setSeleccionados] = useState([]);
  const [soloLectura, setSoloLectura] = useState(false);

  useEffect(() => {
    cargarPerfiles();
    cargarOpciones();
  }, [cargarPerfiles, cargarOpciones]);

  const perfilIdActivo = perfilId ?? (perfiles[0] ? String(perfiles[0].id) : null);

  useEffect(() => {
    if (!perfilIdActivo) return;
    let activo = true;
    cargarPermisos(perfilIdActivo).then((data) => {
      if (activo) setSeleccionados((data?.opcion_ids ?? []).map(String));
    });
    return () => { activo = false; };
  }, [perfilIdActivo, cargarPermisos]);

  const perfilActivo = perfiles.find((perfil) => String(perfil.id) === String(perfilIdActivo)) ?? null;
  const opcionesArbol = useMemo(() => opciones.map((opcion) => ({
    id: opcion.id,
    nombre: opcion.nombre,
    descripcion: opcion.descripcion,
    subsistema: opcion.subsistema,
    orden: opcion.orden,
  })), [opciones]);

  async function guardar() {
    if (!perfilIdActivo) return;
    const data = await guardarPermisos(perfilIdActivo, seleccionados.map(Number));
    if (data) notificar({ tipo: 'success', titulo: 'Permisos actualizados', mensaje: 'Los permisos del perfil quedaron registrados.' });
  }

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo="Gestión de Permisos"
        descripcion="Selecciona un perfil y marca las opciones a las que podrá acceder."
        breadcrumbs={[{ label: 'Seguridad', onClick: onNavegar ? () => onNavegar('/seguridad') : undefined }, { label: 'Permisos' }]}
        badge={{ etiqueta: loading ? 'Guardando' : 'Datos reales', variante: 'info' }}
      />
      <div className={styles.diseno}>
        <aside className={styles.selector} aria-label="Selector de perfiles">
          <div className={styles.selectorHeader}>
            <h3 className={styles.tituloSeccion}>Perfiles</h3>
            <Badge size="sm">{perfiles.length}</Badge>
          </div>
          <div className={styles.lista}>
            {perfiles.map((perfil) => (
              <button
                key={perfil.id}
                type="button"
                className={cx(styles.perfil, String(perfil.id) === String(perfilIdActivo) && styles.perfilActivo)}
                onClick={() => setPerfilId(String(perfil.id))}
                aria-pressed={String(perfil.id) === String(perfilIdActivo)}
              >
                <strong>{perfil.nombre_perfil}</strong>
                <small>{perfil.descripcion || 'Sin descripción'}</small>
              </button>
            ))}
          </div>
        </aside>
        <section className={styles.editor}>
          <div className={styles.barra}>
            <div className={styles.perfilSeleccionado}>
              <span>Perfil seleccionado</span>
              <strong>{perfilActivo?.nombre_perfil ?? '—'}</strong>
            </div>
            <div className={styles.acciones}>
              <Switch checked={soloLectura} label="Solo lectura" onChange={(evento) => setSoloLectura(evento.target.checked)} />
              <Button iconLeft="check" onClick={guardar} disabled={soloLectura || loading}>Guardar permisos</Button>
            </div>
          </div>
          {error && <p role="alert">{error}</p>}
          <PermisosTree
            opciones={opcionesArbol}
            seleccionados={seleccionados}
            onSeleccionChange={(nuevos) => setSeleccionados((nuevos ?? []).map(String))}
            soloLectura={soloLectura}
            titulo="Opciones por subsistema"
          />
        </section>
      </div>
    </div>
  );
}

export default PermisosPage;
