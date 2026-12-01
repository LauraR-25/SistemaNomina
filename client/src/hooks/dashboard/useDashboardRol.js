import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../services/api.js';
import {
  periodoActualDashboard,
  proximaCuotaDashboard,
  reciboMasReciente,
} from '../../pages/dashboard/dashboardPage.model.js';

async function consultar(endpoint) {
  const respuesta = await api.get(endpoint);
  if (!respuesta.ok) {
    throw new Error(respuesta.message || 'No fue posible cargar el dashboard.');
  }
  return respuesta.data;
}

async function cargarDashboardRol(rol) {
  if (rol === 'ADMIN') {
    const [nomina, usuarios] = await Promise.all([
      consultar('/nomina/dashboard'),
      consultar('/seguridad/usuarios'),
    ]);
    return { nomina, usuarios };
  }

  if (rol === 'CONTADOR') {
    const nomina = await consultar('/nomina/dashboard');
    const periodo = periodoActualDashboard(nomina?.periodos);
    const prenomina = periodo
      ? await consultar(`/nomina/prenomina/${periodo.id}`)
      : null;
    return { nomina, periodo, prenomina };
  }

  if (rol === 'RRHH') {
    const [personas, contratos, novedades] = await Promise.all([
      consultar('/rrhh/personas'),
      consultar('/rrhh/contratos'),
      consultar('/conceptos/novedades'),
    ]);
    return { personas, contratos, novedades };
  }

  if (rol === 'USUARIO') {
    const [recibos, prestamos] = await Promise.all([
      consultar('/mis/recibos'),
      consultar('/mis/prestamos'),
    ]);
    const prestamosActivos = (Array.isArray(prestamos) ? prestamos : [])
      .filter((prestamo) => prestamo.estado === 'ACTIVO');
    const cuotasPorPrestamo = await Promise.all(
      prestamosActivos.map((prestamo) =>
        consultar(`/mis/prestamos/${prestamo.id}/cuotas`)
      )
    );
    const cuotas = cuotasPorPrestamo.flat();
    const cuota = proximaCuotaDashboard(cuotas);
    const indicePrestamoCuota = cuotasPorPrestamo.findIndex((lista) =>
      lista.some((item) => String(item.id) === String(cuota?.id))
    );
    const prestamoCuota = prestamosActivos[indicePrestamoCuota] ?? null;
    return {
      recibo: reciboMasReciente(recibos),
      prestamo: prestamosActivos[0] ?? null,
      cuota,
      prestamoCuota,
    };
  }

  return null;
}

export function useDashboardRol(rol) {
  const [datos, setDatos] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const solicitud = useRef(0);

  const cargar = useCallback(async () => {
    const idSolicitud = ++solicitud.current;
    if (!rol) {
      setDatos(null);
      setError(null);
      setLoading(false);
      return null;
    }

    setLoading(true);
    setError(null);
    try {
      const resultado = await cargarDashboardRol(rol);
      if (solicitud.current !== idSolicitud) return null;
      setDatos(resultado);
      return resultado;
    } catch (consultaError) {
      if (solicitud.current !== idSolicitud) return null;
      setDatos(null);
      setError(consultaError.message || 'No fue posible cargar el dashboard.');
      return null;
    } finally {
      if (solicitud.current === idSolicitud) setLoading(false);
    }
  }, [rol]);

  useEffect(() => {
    let activo = true;
    Promise.resolve().then(() => {
      if (activo) cargar();
    });
    return () => {
      activo = false;
      solicitud.current += 1;
    };
  }, [cargar]);

  return { datos, loading, error, cargar };
}

export default useDashboardRol;
