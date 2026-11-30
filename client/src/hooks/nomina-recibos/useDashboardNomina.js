import { useCallback, useState } from 'react';
import { api } from '../../services/api.js';

export function useDashboardNomina() {
  const [datos, setDatos] = useState({ generales: {}, periodos: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const cargarDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/nomina/dashboard');
      if (!res.ok) {
        setError(res.message || 'No fue posible cargar el dashboard.');
        setDatos({ generales: {}, periodos: [] });
        return;
      }
      setDatos({
        generales: res.data?.generales ?? {},
        periodos: Array.isArray(res.data?.periodos) ? res.data.periodos : [],
      });
    } catch {
      setError('Error de conexión al cargar el dashboard.');
      setDatos({ generales: {}, periodos: [] });
    } finally {
      setLoading(false);
    }
  }, []);

  return { datos, loading, error, cargarDashboard };
}

export default useDashboardNomina;
