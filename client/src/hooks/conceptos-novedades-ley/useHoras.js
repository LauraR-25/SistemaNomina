import { useCallback, useState } from 'react';
import { del, get, patch, post } from '../../services/api';

const API_URL = '/conceptos/horas';

function resolver(respuesta, mensaje) {
  if (!respuesta?.ok) throw new Error(respuesta?.message || mensaje);
  return respuesta.data;
}

export function useHoras() {
  const [horas, setHoras] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const cargarHoras = useCallback(async (filtros = {}) => {
    setLoading(true);
    setError('');
    try {
      const query = new URLSearchParams();
      Object.entries(filtros).forEach(([clave, valor]) => {
        if (valor) query.set(clave, valor);
      });
      const sufijo = query.toString() ? `?${query}` : '';
      const datos = resolver(await get(`${API_URL}${sufijo}`), 'No fue posible cargar las horas.');
      setHoras(Array.isArray(datos) ? datos : []);
      return datos;
    } catch (err) {
      setError(err.message || 'No fue posible cargar las horas.');
      setHoras([]);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const registrarHora = useCallback(async (datos) => {
    const creado = resolver(await post(API_URL, datos), 'No fue posible registrar las horas.');
    await cargarHoras();
    return creado;
  }, [cargarHoras]);

  const actualizarHora = useCallback(async (id, datos) => {
    const actualizado = resolver(await patch(`${API_URL}/${id}`, datos), 'No fue posible actualizar el registro.');
    await cargarHoras();
    return actualizado;
  }, [cargarHoras]);

  const cambiarEstadoHora = useCallback(async (id, estado) => {
    const actualizado = resolver(
      await patch(`${API_URL}/${id}/estado`, { estado }),
      'No fue posible cambiar el estado del registro.'
    );
    await cargarHoras();
    return actualizado;
  }, [cargarHoras]);

  const eliminarHora = useCallback(async (id) => {
    const eliminado = resolver(await del(`${API_URL}/${id}`), 'No fue posible eliminar el registro.');
    await cargarHoras();
    return eliminado;
  }, [cargarHoras]);

  return {
    horas,
    loading,
    error,
    cargarHoras,
    registrarHora,
    actualizarHora,
    cambiarEstadoHora,
    eliminarHora,
  };
}

export default useHoras;
