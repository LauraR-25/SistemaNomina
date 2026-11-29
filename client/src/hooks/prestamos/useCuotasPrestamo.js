import { useCallback, useMemo, useState } from 'react';
import { get, patch } from '../../services/api.js';

function resolver(respuesta, mensaje) {
  if (!respuesta?.ok) throw new Error(respuesta?.message || mensaje);
  return respuesta.data;
}

export function useCuotasPrestamo(empresaId) {
  const headers = useMemo(
    () => (empresaId ? { 'x-empresa-id': String(empresaId) } : undefined),
    [empresaId]
  );
  const [cuotas, setCuotas] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const cargarCuotas = useCallback(async (prestamoId) => {
    if (!prestamoId) {
      setCuotas([]);
      return [];
    }
    setLoading(true);
    setError(null);
    try {
      const datos = resolver(
        await get(`/prestamos/${prestamoId}/cuotas`, headers),
        'No fue posible cargar las cuotas.'
      );
      setCuotas(Array.isArray(datos) ? datos : []);
      return datos;
    } catch (err) {
      setError(err.message || 'No fue posible cargar las cuotas.');
      setCuotas([]);
      return [];
    } finally {
      setLoading(false);
    }
  }, [headers]);

  const actualizarCuota = useCallback(async (id, datos, prestamoId) => {
    const actualizada = resolver(
      await patch(`/prestamos/cuotas/${id}`, datos, headers),
      'No fue posible actualizar la cuota.'
    );
    await cargarCuotas(prestamoId);
    return actualizada;
  }, [cargarCuotas, headers]);

  return { cuotas, loading, error, cargarCuotas, actualizarCuota };
}

export default useCuotasPrestamo;
