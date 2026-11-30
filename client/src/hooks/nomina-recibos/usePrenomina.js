import { useState, useCallback } from 'react';
import { api } from '../../services/api.js';

export function usePrenomina() {
  const [filas, setFilas] = useState([]);
  const [ejecucion, setEjecucion] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const ejecutar = useCallback(async (peticion) => {
    setLoading(true);
    setError(null);
    try {
      const res = await peticion();
      if (!res.ok) {
        setError(res.message || 'No fue posible procesar la prenómina.');
        return null;
      }
      setEjecucion(res.data?.ejecucion ?? null);
      setFilas(Array.isArray(res.data?.filas) ? res.data.filas : []);
      return res.data;
    } catch {
      setError('Error de conexión al consultar la prenómina.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const cargarPrenomina = useCallback(
    (periodoId) => ejecutar(() => api.get(`/nomina/prenomina/${periodoId}`)),
    [ejecutar]
  );
  const calcularPrenomina = useCallback(
    (periodoId) => ejecutar(() => api.post(`/nomina/prenomina/${periodoId}/calcular`)),
    [ejecutar]
  );
  const recalcularPrenomina = useCallback(
    (periodoId) => ejecutar(() => api.post(`/nomina/prenomina/${periodoId}/recalcular`)),
    [ejecutar]
  );
  const aprobarPrenomina = useCallback(
    (periodoId) => ejecutar(() => api.patch(`/nomina/prenomina/${periodoId}/aprobar`)),
    [ejecutar]
  );
  const descartarPrenomina = useCallback(
    (periodoId) => ejecutar(() => api.delete(`/nomina/prenomina/${periodoId}`)),
    [ejecutar]
  );
  const procesarNomina = useCallback(
    (periodoId) => ejecutar(() => api.post(`/nomina/periodos/${periodoId}/procesar`)),
    [ejecutar]
  );

  return {
    filas,
    ejecucion,
    loading,
    error,
    cargarPrenomina,
    calcularPrenomina,
    recalcularPrenomina,
    aprobarPrenomina,
    descartarPrenomina,
    procesarNomina,
  };
}

export default usePrenomina;
