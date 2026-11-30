import { useState, useCallback } from 'react';
import { api } from '../../services/api.js';

export function usePeriodos(empresaId) {
  const [periodos, setPeriodos] = useState([]);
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

  const cargarPeriodos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = empresaId ? `?empresaId=${encodeURIComponent(empresaId)}` : '';
      const res = await api.get(`/nomina/periodos${query}`);
      if (!res.ok) { setError(res.message || 'Error al cargar los períodos.'); setPeriodos([]); return []; }
      const filas = Array.isArray(res.data) ? res.data : [];
      setPeriodos(filas);
      return filas;
    } catch {
      setError('Error de conexión al cargar los períodos.');
      setPeriodos([]);
      return [];
    } finally { setLoading(false); }
  }, [empresaId]);

  const crearPeriodo = useCallback((datos) => ejecutar(() => api.post('/nomina/periodos', datos)), [ejecutar]);
  const actualizarPeriodo = useCallback((id, datos) => ejecutar(() => api.patch(`/nomina/periodos/${id}`, datos)), [ejecutar]);
  const cambiarEstadoPeriodo = useCallback((id, estado) => ejecutar(() => api.patch(`/nomina/periodos/${id}/estado`, { estado })), [ejecutar]);
  const anularPeriodo = useCallback((id) => ejecutar(() => api.delete(`/nomina/periodos/${id}`)), [ejecutar]);

  return { periodos, loading, error, cargarPeriodos, crearPeriodo, actualizarPeriodo, cambiarEstadoPeriodo, anularPeriodo };
}

export default usePeriodos;
