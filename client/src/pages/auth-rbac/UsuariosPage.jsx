import { useEffect, useMemo, useState } from 'react';
import { TablaUsuarios } from '../../components/auth-rbac/TablaUsuarios/index.js';
import { UsuarioForm } from '../../components/auth-rbac/UsuarioForm/index.js';
import { Modal, PageHeader, Pagination, SearchInput, Select, Toolbar } from '../../components/common/index.js';
import { useAccionesPermitidas } from '../../hooks/auth-rbac/useAccionesPermitidas.js';
import { useAuth } from '../../hooks/auth-rbac/useAuth.js';
import { useSeguridad } from '../../hooks/auth-rbac/useSeguridad.js';
import { usePersonas } from '../../hooks/rrhh-contratos/usePersonas.js';
import { useNotificacion } from '../../hooks/ui/useNotificacion.js';
import { useTablaControles } from '../../hooks/ui/useTablaControles.js';
import styles from './UsuariosPage.module.css';

const FILTROS_ESTADO = [
  { value: 'ACTIVO', label: 'Activos' },
  { value: 'INACTIVO', label: 'Inactivos' },
];

export function UsuariosPage({ onNavegar }) {
  const {
    crear: puedeCrear,
    editar: puedeEditar,
    cambiarEstado: puedeCambiarEstado,
    restablecerClave: puedeRestablecerClave,
    bloquear: puedeBloquear,
  } = useAccionesPermitidas('seguridad-usuarios');
  const { notificar } = useNotificacion();
  const { empresa } = useAuth();
  const { personas, cargarPersonas } = usePersonas(empresa?.id);
  const {
    usuarios,
    perfiles,
    loading,
    error,
    cargarUsuarios,
    cargarPerfiles,
    crearUsuario,
    actualizarUsuario,
    cambiarEstadoUsuario,
    restablecerClaveUsuario,
    cambiarBloqueoUsuario,
  } = useSeguridad();
  const [texto, setTexto] = useState('');
  const [estado, setEstado] = useState('');
  const [usuarioEditado, setUsuarioEditado] = useState(null);

  useEffect(() => {
    cargarPersonas();
    cargarUsuarios();
    cargarPerfiles();
  }, [cargarPersonas, cargarUsuarios, cargarPerfiles]);

  const registros = useMemo(() => usuarios.filter((usuario) => {
    const coincideEstado = !estado || (estado === 'ACTIVO' ? usuario.activo : !usuario.activo);
    const termino = texto.trim().toLowerCase();
    if (!coincideEstado) return false;
    if (!termino) return true;
    const persona = usuario.persona ?? {};
    const perfilTexto = (usuario.perfiles ?? []).map((perfil) => perfil.nombre_perfil ?? perfil.nombre ?? '').join(' ');
    return [usuario.username, persona.primer_nombre, persona.primer_apellido, persona.cedula, perfilTexto].join(' ').toLowerCase().includes(termino);
  }), [usuarios, texto, estado]);

  const tabla = useTablaControles(registros, { campos: ['username', 'persona_id', 'activo'] });

  async function guardar(payload) {
    const data = usuarioEditado?.id
      ? await actualizarUsuario(usuarioEditado.id, payload)
      : await crearUsuario(payload);
    if (data) {
      setUsuarioEditado(null);
      await cargarUsuarios();
      notificar({ tipo: 'success', titulo: usuarioEditado?.id ? 'Usuario actualizado' : 'Usuario creado', mensaje: 'Los cambios quedaron registrados.' });
    }
  }

  async function cambiarEstado(usuario) {
    const data = await cambiarEstadoUsuario(usuario.id, !usuario.activo);
    if (data) {
      await cargarUsuarios();
      notificar({ tipo: 'success', titulo: usuario.activo ? 'Usuario desactivado' : 'Usuario activado', mensaje: 'El estado fue actualizado.' });
    }
  }

  async function restablecerClave(usuario) {
    const data = await restablecerClaveUsuario(usuario.id);
    if (data) {
      await cargarUsuarios();
      notificar({ tipo: 'success', titulo: 'Clave restablecida', mensaje: `Clave temporal de ${usuario.username}: ${data.clave_temporal}` });
    }
  }

  async function alternarBloqueo(usuario) {
    const bloqueado = !usuario.bloqueado_hasta;
    const data = await cambiarBloqueoUsuario(usuario.id, bloqueado);
    if (data) {
      await cargarUsuarios();
      notificar({ tipo: 'success', titulo: bloqueado ? 'Usuario bloqueado' : 'Usuario desbloqueado', mensaje: 'El estado de bloqueo fue actualizado.' });
    }
  }

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo="Gestión de Usuarios"
        descripcion="Administra usuarios, personas asociadas y perfiles asignados."
        breadcrumbs={[{ label: 'Seguridad', onClick: onNavegar ? () => onNavegar('/seguridad') : undefined }, { label: 'Usuarios' }]}
        badge={{ etiqueta: loading ? 'Cargando' : 'Datos reales', variante: 'info' }}
      />
      <Toolbar
        search={<SearchInput value={texto} onValueChange={setTexto} placeholder="Buscar por usuario, persona o perfil" ariaLabel="Buscar usuarios" />}
        filters={<Select size="sm" value={estado} onChange={(evento) => setEstado(evento.target.value)} options={FILTROS_ESTADO} placeholder="Todos los estados" aria-label="Filtrar usuarios por estado" />}
        onCreate={puedeCrear
          ? () => setUsuarioEditado({ id: null, datos: {} })
          : undefined}
        createLabel="Nuevo usuario"
      />
      <div className={styles.contenido}>
        <TablaUsuarios
          datos={tabla.filasVisibles}
          personas={personas}
          perfiles={perfiles}
          onEditar={puedeEditar
            ? (usuario) => setUsuarioEditado({ id: usuario.id, datos: usuario })
            : undefined}
          onCambiarEstado={puedeCambiarEstado ? cambiarEstado : undefined}
          onRestablecerClave={puedeRestablecerClave
            ? restablecerClave
            : undefined}
          onCambiarBloqueo={puedeBloquear ? alternarBloqueo : undefined}
          loading={loading}
          error={error}
          onRetry={cargarUsuarios}
          orden={{ key: tabla.orden.campo, dir: tabla.orden.direccion }}
          onSort={({ key }) => tabla.cambiarOrden(key)}
        />
        <Pagination page={tabla.pagina} total={tabla.total} pageSize={tabla.tamPagina} onChange={tabla.setPagina} onPageSizeChange={tabla.setTamPagina} />
      </div>
      <Modal abierto={Boolean(usuarioEditado) && (usuarioEditado?.id ? puedeEditar : puedeCrear)} onClose={() => setUsuarioEditado(null)} titulo={usuarioEditado?.id ? 'Editar usuario' : 'Nuevo usuario'} descripcion="La contraseña inicial solo se solicita al crear el usuario." size="lg">
        {usuarioEditado && (
          <UsuarioForm
            initialData={usuarioEditado.datos}
            personas={personas}
            perfiles={perfiles}
            onSubmit={guardar}
            onCancel={() => setUsuarioEditado(null)}
            loading={loading}
            submitLabel={usuarioEditado.id ? 'Guardar cambios' : 'Crear usuario'}
          />
        )}
      </Modal>
    </div>
  );
}

export default UsuariosPage;
