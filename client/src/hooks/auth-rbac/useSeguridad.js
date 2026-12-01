import { useCallback, useState } from 'react';
import { api } from '../../services/api.js';

export function useSeguridad() {
  const [usuarios, setUsuarios] = useState([]);
  const [perfiles, setPerfiles] = useState([]);
  const [opciones, setOpciones] = useState([]);
  const [metodos, setMetodos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const ejecutar = useCallback(async (peticion) => {
    setLoading(true);
    setError(null);
    try {
      const res = await peticion();
      if (!res.ok) { setError(res.message || 'No fue posible completar la operación.'); return null; }
      return res.data;
    } catch {
      setError('Error de conexión con el servidor.');
      return null;
    } finally { setLoading(false); }
  }, []);

  const cargarUsuarios = useCallback(async () => {
    const data = await ejecutar(() => api.get('/seguridad/usuarios'));
    if (Array.isArray(data)) setUsuarios(data);
  }, [ejecutar]);
  const crearUsuario = useCallback((datos) => ejecutar(() => api.post('/seguridad/usuarios', datos)), [ejecutar]);
  const actualizarUsuario = useCallback((id, datos) => ejecutar(() => api.patch(`/seguridad/usuarios/${id}`, datos)), [ejecutar]);
  const cambiarEstadoUsuario = useCallback((id, activo) => ejecutar(() => api.patch(`/seguridad/usuarios/${id}/estado`, { activo })), [ejecutar]);
  const restablecerClaveUsuario = useCallback((id) => ejecutar(() => api.post(`/seguridad/usuarios/${id}/restablecer-clave`, {})), [ejecutar]);
  const cambiarBloqueoUsuario = useCallback((id, bloqueado) => ejecutar(() => api.post(`/seguridad/usuarios/${id}/bloqueo`, { bloqueado })), [ejecutar]);

  const cargarPerfiles = useCallback(async () => {
    const data = await ejecutar(() => api.get('/seguridad/perfiles'));
    if (Array.isArray(data)) setPerfiles(data);
  }, [ejecutar]);
  const crearPerfil = useCallback((datos) => ejecutar(() => api.post('/seguridad/perfiles', datos)), [ejecutar]);
  const actualizarPerfil = useCallback((id, datos) => ejecutar(() => api.patch(`/seguridad/perfiles/${id}`, datos)), [ejecutar]);
  const eliminarPerfil = useCallback((id) => ejecutar(() => api.delete(`/seguridad/perfiles/${id}`)), [ejecutar]);

  const cargarOpciones = useCallback(async () => {
    const data = await ejecutar(() => api.get('/seguridad/opciones'));
    if (Array.isArray(data)) setOpciones(data);
  }, [ejecutar]);
  const cargarMetodos = useCallback(async () => {
    const data = await ejecutar(() => api.get('/seguridad/metodos'));
    if (Array.isArray(data)) setMetodos(data);
  }, [ejecutar]);
  const cargarPermisos = useCallback(
    (perfilId) => ejecutar(() => api.get(`/seguridad/perfiles/${perfilId}/permisos`)),
    [ejecutar]
  );
  const guardarPermisos = useCallback(
    (perfilId, opcionIds, metodoIds = undefined) => ejecutar(() => api.put(`/seguridad/perfiles/${perfilId}/permisos`, {
      opcion_ids: opcionIds,
      ...(Array.isArray(metodoIds) ? { metodo_ids: metodoIds } : {}),
    })),
    [ejecutar]
  );

  return {
    usuarios,
    perfiles,
    opciones,
    metodos,
    loading,
    error,
    cargarUsuarios,
    crearUsuario,
    actualizarUsuario,
    cambiarEstadoUsuario,
    restablecerClaveUsuario,
    cambiarBloqueoUsuario,
    cargarPerfiles,
    crearPerfil,
    actualizarPerfil,
    eliminarPerfil,
    cargarOpciones,
    cargarMetodos,
    cargarPermisos,
    guardarPermisos,
  };
}

export default useSeguridad;
