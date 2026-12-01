import { useCallback, useMemo, useState } from 'react';
import { get, patch, post } from '../../services/api.js';

function headersEmpresa(empresaId) {
  return empresaId ? { 'x-empresa-id': String(empresaId) } : undefined;
}

function resolver(respuesta, mensaje) {
  if (!respuesta?.ok) throw new Error(respuesta?.message || mensaje);
  return respuesta.data;
}

export function usePrestamos(empresaId) {
  const headers = useMemo(() => headersEmpresa(empresaId), [empresaId]);
  const [prestamos, setPrestamos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const cargarPrestamos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const datos = resolver(await get('/prestamos', headers), 'Error al cargar los préstamos.');
      setPrestamos(Array.isArray(datos) ? datos : []);
      return datos;
    } catch (err) {
      setError(err.message || 'Error al cargar los préstamos.');
      setPrestamos([]);
      return [];
    } finally {
      setLoading(false);
    }
  }, [headers]);

  const crearPrestamo = useCallback(async (datos) => {
    const creado = resolver(await post('/prestamos', datos, headers), 'No fue posible registrar el préstamo.');
    await cargarPrestamos();
    return creado;
  }, [cargarPrestamos, headers]);

  const anularPrestamo = useCallback(async (id) => {
    const anulado = resolver(
      await patch(`/prestamos/${id}`, { estado: 'ANULADO' }, headers),
      'No fue posible anular el préstamo.'
    );
    await cargarPrestamos();
    return anulado;
  }, [cargarPrestamos, headers]);

  const aprobarPrestamo = useCallback(async (id) => {
    const aprobado = resolver(
      await patch(`/prestamos/${id}/aprobar`, {}, headers),
      'No fue posible aprobar el préstamo.'
    );
    await cargarPrestamos();
    return aprobado;
  }, [cargarPrestamos, headers]);

  return {
    prestamos,
    loading,
    error,
    cargarPrestamos,
    crearPrestamo,
    anularPrestamo,
    aprobarPrestamo,
  };
}

export default usePrestamos;
