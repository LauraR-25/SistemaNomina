import { useState, useCallback } from 'react';
import { api } from '../../services/api.js';

export function useRecibos() {
  const [recibos, setRecibos] = useState([]);
  const [reciboSeleccionado, setReciboSeleccionado] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const cargarRecibos = useCallback(async ({ periodoId = '', estado = '' } = {}) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (periodoId) params.set('periodoId', periodoId);
      if (estado) params.set('estado', estado);
      const suffix = params.toString() ? `?${params.toString()}` : '';
      const res = await api.get(`/nomina/recibos${suffix}`);
      if (!res.ok) {
        setError(res.message || 'No fue posible cargar los recibos.');
        setRecibos([]);
        return [];
      }
      const filas = Array.isArray(res.data) ? res.data : [];
      setRecibos(filas);
      return filas;
    } catch {
      setError('Error de conexión al cargar los recibos.');
      setRecibos([]);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const obtenerRecibo = useCallback(async (reciboId) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/nomina/recibos/${reciboId}`);
      if (!res.ok) {
        setError(res.message || 'No fue posible cargar el recibo.');
        return null;
      }
      setReciboSeleccionado(res.data);
      return res.data;
    } catch {
      setError('Error de conexión al cargar el recibo.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const pagarRecibo = useCallback(async (reciboId, datos) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.patch(`/nomina/recibos/${reciboId}/pagar`, datos);
      if (!res.ok) {
        setError(res.message || 'No fue posible registrar el pago.');
        return null;
      }
      setReciboSeleccionado(res.data);
      setRecibos((actuales) => actuales.map((recibo) =>
        String(recibo.id) === String(reciboId) ? res.data : recibo
      ));
      return res.data;
    } catch {
      setError('Error de conexión al registrar el pago.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const seleccionarRecibo = useCallback((recibo) => setReciboSeleccionado(recibo), []);
  const limpiarRecibo = useCallback(() => setReciboSeleccionado(null), []);

  return {
    recibos,
    reciboSeleccionado,
    loading,
    error,
    cargarRecibos,
    obtenerRecibo,
    pagarRecibo,
    seleccionarRecibo,
    limpiarRecibo,
  };
}

export default useRecibos;
