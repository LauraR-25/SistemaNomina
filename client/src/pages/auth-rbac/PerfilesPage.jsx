import { useEffect, useMemo, useState } from 'react';
import { PerfilForm } from '../../components/auth-rbac/PerfilForm/index.js';
import { TablaPerfiles } from '../../components/auth-rbac/TablaPerfiles/index.js';
import { Modal, PageHeader, Pagination, SearchInput, Toolbar } from '../../components/common/index.js';
import { useAccionesPermitidas } from '../../hooks/auth-rbac/useAccionesPermitidas.js';
import { useSeguridad } from '../../hooks/auth-rbac/useSeguridad.js';
import { useNotificacion } from '../../hooks/ui/useNotificacion.js';
import { useTablaControles } from '../../hooks/ui/useTablaControles.js';
import styles from './PerfilesPage.module.css';

export function PerfilesPage({ onNavegar }) {
  const {
    crear: puedeCrear,
    editar: puedeEditar,
    eliminar: puedeEliminar,
    cambiarEstado: puedeCambiarEstado,
  } = useAccionesPermitidas('seguridad-perfiles');
  const { notificar } = useNotificacion();
  const { perfiles, loading, error, cargarPerfiles, crearPerfil, actualizarPerfil, eliminarPerfil } = useSeguridad();
  const [texto, setTexto] = useState('');
  const [perfilEditado, setPerfilEditado] = useState(null);

  useEffect(() => { cargarPerfiles(); }, [cargarPerfiles]);

  const registros = useMemo(() => {
    const termino = texto.trim().toLowerCase();
    if (!termino) return perfiles;
    return perfiles.filter((perfil) => [perfil.nombre_perfil, perfil.descripcion].join(' ').toLowerCase().includes(termino));
  }, [perfiles, texto]);

  const tabla = useTablaControles(registros, { campos: ['nombre_perfil', 'descripcion', 'activo'] });

  async function guardar(payload) {
    const data = perfilEditado?.id
      ? await actualizarPerfil(perfilEditado.id, payload)
      : await crearPerfil(payload);
    if (data) {
      setPerfilEditado(null);
      await cargarPerfiles();
      notificar({ tipo: 'success', titulo: perfilEditado?.id ? 'Perfil actualizado' : 'Perfil creado', mensaje: 'Los cambios quedaron registrados.' });
    }
  }

  async function cambiarEstado(perfil) {
    const data = await actualizarPerfil(perfil.id, { nombre_perfil: perfil.nombre_perfil, descripcion: perfil.descripcion ?? '', activo: !perfil.activo });
    if (data) {
      await cargarPerfiles();
      notificar({ tipo: 'success', titulo: perfil.activo ? 'Perfil desactivado' : 'Perfil activado', mensaje: 'El estado fue actualizado.' });
    }
  }

  async function confirmarEliminacion(perfil) {
    const data = await eliminarPerfil(perfil.id);
    if (data) {
      await cargarPerfiles();
      notificar({ tipo: 'success', titulo: 'Perfil eliminado', mensaje: 'El perfil fue eliminado.' });
    }
  }

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo="Gestión de Perfiles"
        descripcion="Define perfiles de acceso y mantiene su información actualizada."
        breadcrumbs={[{ label: 'Seguridad', onClick: onNavegar ? () => onNavegar('/seguridad') : undefined }, { label: 'Perfiles' }]}
        badge={{ etiqueta: loading ? 'Cargando' : 'Datos reales', variante: 'info' }}
      />
      <Toolbar
        search={<SearchInput value={texto} onValueChange={setTexto} placeholder="Buscar por nombre o descripción" ariaLabel="Buscar perfiles" />}
        onCreate={puedeCrear
          ? () => setPerfilEditado({ id: null, datos: {} })
          : undefined}
        createLabel="Nuevo perfil"
      />
      <div className={styles.contenido}>
        <TablaPerfiles
          datos={tabla.filasVisibles}
          onEditar={puedeEditar
            ? (perfil) => setPerfilEditado({ id: perfil.id, datos: perfil })
            : undefined}
          onCambiarEstado={puedeCambiarEstado ? cambiarEstado : undefined}
          onEliminar={puedeEliminar ? confirmarEliminacion : undefined}
          loading={loading}
          error={error}
          onRetry={cargarPerfiles}
          orden={{ key: tabla.orden.campo, dir: tabla.orden.direccion }}
          onSort={({ key }) => tabla.cambiarOrden(key)}
        />
        <Pagination page={tabla.pagina} total={tabla.total} pageSize={tabla.tamPagina} onChange={tabla.setPagina} onPageSizeChange={tabla.setTamPagina} />
      </div>
      <Modal abierto={Boolean(perfilEditado)} onClose={() => setPerfilEditado(null)} titulo={perfilEditado?.id ? 'Editar perfil' : 'Nuevo perfil'} descripcion="Los cambios se guardan en el servidor.">
        {perfilEditado && (
          <PerfilForm
            initialData={perfilEditado.datos}
            onSubmit={guardar}
            onCancel={() => setPerfilEditado(null)}
            loading={loading}
            submitLabel={perfilEditado.id ? 'Guardar cambios' : 'Crear perfil'}
          />
        )}
      </Modal>
    </div>
  );
}

export default PerfilesPage;
