import { useEffect, useMemo, useState } from 'react';
import { MetodosTree } from '../../components/auth-rbac/MetodosTree/index.js';
import { PermisosTree } from '../../components/auth-rbac/PermisosTree/index.js';
import { Badge, Button, PageHeader, Switch } from '../../components/common/index.js';
import { useAccionesPermitidas } from '../../hooks/auth-rbac/useAccionesPermitidas.js';
import { useAuth } from '../../hooks/auth-rbac/useAuth.js';
import { useSeguridad } from '../../hooks/auth-rbac/useSeguridad.js';
import { useNotificacion } from '../../hooks/ui/useNotificacion.js';
import cx from '../../utils/cx.js';
import styles from './PermisosPage.module.css';

export function PermisosPage({ onNavegar }) {
  const { notificar } = useNotificacion();
  const { refrescarSesion } = useAuth();
  const { guardar: puedeGuardar } = useAccionesPermitidas('seguridad-permisos');
  const {
    perfiles,
    opciones,
    metodos,
    loading,
    error,
    cargarPerfiles,
    cargarOpciones,
    cargarMetodos,
    cargarPermisos,
    guardarPermisos,
  } = useSeguridad();
  const [perfilId, setPerfilId] = useState(null);
  const [seleccionados, setSeleccionados] = useState([]);
  const [metodosSeleccionados, setMetodosSeleccionados] = useState([]);
  const [soloLectura, setSoloLectura] = useState(false);

  useEffect(() => {
    cargarPerfiles();
    cargarOpciones();
    cargarMetodos();
  }, [cargarPerfiles, cargarOpciones, cargarMetodos]);

  const perfilIdActivo = perfilId ?? (perfiles[0] ? String(perfiles[0].id) : null);

  useEffect(() => {
    if (!perfilIdActivo) return;
    let activo = true;
    cargarPermisos(perfilIdActivo).then((data) => {
      if (!activo) return;
      setSeleccionados((data?.opcion_ids ?? []).map(String));
      setMetodosSeleccionados((data?.metodo_ids ?? []).map(String));
    });
    return () => {
      activo = false;
    };
  }, [perfilIdActivo, cargarPermisos]);

  const perfilActivo = perfiles.find(
    (perfil) => String(perfil.id) === String(perfilIdActivo)
  ) ?? null;

  const opcionesArbol = useMemo(
    () =>
      opciones.map((opcion) => ({
        id: opcion.id,
        nombre: opcion.nombre,
        descripcion: opcion.descripcion,
        subsistema: opcion.subsistema,
        orden: opcion.orden,
      })),
    [opciones]
  );

  const deshabilitado = soloLectura || !puedeGuardar || loading;

  async function guardar() {
    if (!perfilIdActivo || deshabilitado) return;
    const data = await guardarPermisos(
      perfilIdActivo,
      seleccionados.map(Number),
      metodosSeleccionados.map(Number)
    );
    if (data) {
      await refrescarSesion();
      notificar({
        tipo: 'exito',
        titulo: 'Permisos actualizados',
        mensaje: 'Los permisos del perfil quedaron registrados.',
      });
    }
  }

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo="Gestión de Permisos"
        descripcion="Selecciona un perfil y marca las opciones y métodos habilitados."
        breadcrumbs={[
          {
            label: 'Seguridad',
            onClick: onNavegar ? () => onNavegar('/seguridad') : undefined,
          },
          { label: 'Permisos' },
        ]}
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
                className={cx(
                  styles.perfil,
                  String(perfil.id) === String(perfilIdActivo) && styles.perfilActivo
                )}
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
              <Switch
                checked={soloLectura || !puedeGuardar}
                label="Solo lectura"
                disabled={!puedeGuardar}
                onChange={(evento) => setSoloLectura(evento.target.checked)}
              />
              <Button iconLeft="check" onClick={guardar} disabled={deshabilitado}>
                Guardar permisos
              </Button>
            </div>
          </div>
          {error && <p role="alert">{error}</p>}
          <div className={styles.arboles}>
            <PermisosTree
              opciones={opcionesArbol}
              seleccionados={seleccionados}
              onSeleccionChange={(nuevos) => setSeleccionados((nuevos ?? []).map(String))}
              soloLectura={deshabilitado}
              titulo="Opciones por subsistema"
            />
            <MetodosTree
              metodos={metodos}
              seleccionados={metodosSeleccionados}
              onSeleccionChange={(nuevos) =>
                setMetodosSeleccionados((nuevos ?? []).map(String))
              }
              soloLectura={deshabilitado}
            />
          </div>
        </section>
      </div>
    </div>
  );
}

export default PermisosPage;
