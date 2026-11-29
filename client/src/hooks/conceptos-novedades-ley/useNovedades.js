import { useCallback, useState } from 'react';
import { del, get, patch, post } from '../../services/api';

const API_URL = '/conceptos/novedades';

function resolver(respuesta, mensaje) {
  if (!respuesta?.ok) throw new Error(respuesta?.message || mensaje);
  return respuesta.data;
}

export function useNovedades() {
  const [novedades, setNovedades] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const cargarNovedades = useCallback(async (filtros = {}) => {
    setLoading(true);
    setError('');
    try {
      const query = new URLSearchParams();
      Object.entries(filtros).forEach(([clave, valor]) => {
        if (valor) query.set(clave, valor);
      });
      const sufijo = query.toString() ? `?${query}` : '';
      const datos = resolver(await get(`${API_URL}${sufijo}`), 'No fue posible cargar novedades.');
      setNovedades(Array.isArray(datos) ? datos : []);
      return datos;
    } catch (err) {
      setError(err.message || 'No fue posible cargar novedades.');
      setNovedades([]);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const agregarNovedad = useCallback(async (datos) => {
    const creada = resolver(await post(API_URL, datos), 'No fue posible registrar la novedad.');
    await cargarNovedades();
    return creada;
  }, [cargarNovedades]);

  const actualizarNovedad = useCallback(async (id, datos) => {
    const actualizada = resolver(await patch(`${API_URL}/${id}`, datos), 'No fue posible actualizar la novedad.');
    await cargarNovedades();
    return actualizada;
  }, [cargarNovedades]);

  const cambiarEstadoNovedad = useCallback(async (id, estado) => {
    const actualizada = resolver(
      await patch(`${API_URL}/${id}/estado`, { estado }),
      'No fue posible cambiar el estado de la novedad.'
    );
    await cargarNovedades();
    return actualizada;
  }, [cargarNovedades]);

  const eliminarNovedad = useCallback(async (id) => {
    const eliminada = resolver(await del(`${API_URL}/${id}`), 'No fue posible eliminar la novedad.');
    await cargarNovedades();
    return eliminada;
  }, [cargarNovedades]);

  return {
    novedades,
    loading,
    error,
    cargarNovedades,
    agregarNovedad,
    actualizarNovedad,
    cambiarEstadoNovedad,
    eliminarNovedad,
  };
}

export default useNovedades;
