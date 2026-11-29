import { useCallback, useMemo, useState } from 'react';
import { del, get, patch, post } from '../../services/api';

const BASE = '/conceptos/aportes';

function resolver(respuesta, mensaje) {
  if (!respuesta?.ok) throw new Error(respuesta?.message || mensaje);
  return respuesta.data;
}

export function useAportesLey(empresaId) {
  const headers = useMemo(
    () => (empresaId ? { 'x-empresa-id': String(empresaId) } : undefined),
    [empresaId]
  );
  const [tiposAporte, setTiposAporte] = useState([]);
  const [parametros, setParametros] = useState([]);
  const [afiliaciones, setAfiliaciones] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  const cargarTiposAporte = useCallback(async () => {
    const datos = resolver(await get(`${BASE}/tipos`, headers), 'No fue posible cargar los tipos de aporte.');
    setTiposAporte(Array.isArray(datos) ? datos : []);
    return datos;
  }, [headers]);

  const cargarParametros = useCallback(async () => {
    const datos = resolver(await get(`${BASE}/parametros`, headers), 'No fue posible cargar los parámetros.');
    setParametros(Array.isArray(datos) ? datos : []);
    return datos;
  }, [headers]);

  const cargarAfiliaciones = useCallback(async () => {
    const datos = resolver(await get(`${BASE}/afiliaciones`, headers), 'No fue posible cargar las afiliaciones.');
    setAfiliaciones(Array.isArray(datos) ? datos : []);
    return datos;
  }, [headers]);

  const cargarTodo = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      await Promise.all([cargarTiposAporte(), cargarParametros(), cargarAfiliaciones()]);
    } catch (err) {
      setError(err.message || 'No fue posible cargar los aportes de ley.');
    } finally {
      setCargando(false);
    }
  }, [cargarTiposAporte, cargarParametros, cargarAfiliaciones]);

  const crearParametro = useCallback(async (datos) => {
    const creado = resolver(await post(`${BASE}/parametros`, datos, headers), 'No fue posible crear el parámetro.');
    await cargarParametros();
    return creado;
  }, [cargarParametros, headers]);

  const actualizarParametro = useCallback(async (id, datos) => {
    const actualizado = resolver(await patch(`${BASE}/parametros/${id}`, datos, headers), 'No fue posible actualizar el parámetro.');
    await cargarParametros();
    return actualizado;
  }, [cargarParametros, headers]);

  const crearAfiliacion = useCallback(async (datos) => {
    const creada = resolver(await post(`${BASE}/afiliaciones`, datos, headers), 'No fue posible registrar la afiliación.');
    await cargarAfiliaciones();
    return creada;
  }, [cargarAfiliaciones, headers]);

  const actualizarAfiliacion = useCallback(async (id, datos) => {
    const actualizada = resolver(await patch(`${BASE}/afiliaciones/${id}`, datos, headers), 'No fue posible actualizar la afiliación.');
    await cargarAfiliaciones();
    return actualizada;
  }, [cargarAfiliaciones, headers]);

  const eliminarAfiliacion = useCallback(async (id) => {
    const eliminada = resolver(await del(`${BASE}/afiliaciones/${id}`, headers), 'No fue posible eliminar la afiliación.');
    await cargarAfiliaciones();
    return eliminada;
  }, [cargarAfiliaciones, headers]);

  return {
    tiposAporte,
    parametros,
    afiliaciones,
    cargando,
    error,
    cargarTodo,
    cargarTiposAporte,
    cargarParametros,
    cargarAfiliaciones,
    crearParametro,
    actualizarParametro,
    crearAfiliacion,
    actualizarAfiliacion,
    eliminarAfiliacion,
  };
}

export default useAportesLey;
