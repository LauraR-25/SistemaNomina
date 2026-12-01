import { DEMO_LOCAL_ENABLED } from './local-demo.config.js';
import { ejecutarSolicitudDemoLocal } from './local-demo.service.js';

const BASE_URL =
  import.meta.env.VITE_API_URL
    ? `${import.meta.env.VITE_API_URL.replace(/\/$/, '')}/api`
    : 'http://localhost:3000/api';

const RUTAS_SIN_REFRESH = new Set([
  '/auth/login',
  '/auth/refresh',
  '/auth/logout',
]);

let sesionActiva = null;
let refrescando = null;
let manejadores = {
  onSesionRenovada: null,
  onSesionExpirada: null,
  onRenovacionIniciada: null,
  onRenovacionFinalizada: null,
  onAccesoDenegado: null,
};

export function configurarSesionApi(sesion) {
  sesionActiva = sesion || null;
}

export function configurarManejadoresSesion(nuevos = {}) {
  manejadores = { ...manejadores, ...nuevos };
}

function construirHeaders(opciones, sesion) {
  const headers = {
    'Content-Type': 'application/json',
    ...(opciones.headers || {}),
  };

  if (sesion?.token) {
    headers.Authorization = `Bearer ${sesion.token}`;
  }

  if (sesion?.empresa?.id) {
    headers['x-empresa-id'] = String(sesion.empresa.id);
  }

  return headers;
}

async function ejecutar(url, opciones, sesion) {
  const response = await fetch(url, {
    ...opciones,
    credentials: 'include',
    headers: construirHeaders(opciones, sesion),
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  return { response, data };
}

function normalizarRespuesta(response, data) {
  if (!response.ok || (data && data.ok === false)) {
    return {
      ok: false,
      status: response.status,
      code: data?.code ?? null,
      message: data?.message || 'Error en la solicitud al servidor.',
      data: data?.data ?? null,
    };
  }

  return {
    ok: true,
    status: response.status,
    message: data?.message || 'Operación exitosa.',
    data: data?.data ?? data,
  };
}

async function ejecutarRefresh() {
  try {
    const { response, data } = await ejecutar(
      `${BASE_URL}/auth/refresh`,
      { method: 'POST', body: JSON.stringify({}) },
      null
    );

    if (!response.ok || !data?.ok || !data?.sesion) return null;

    sesionActiva = data.sesion;
    manejadores.onSesionRenovada?.(data.sesion);
    return data.sesion;
  } catch {
    return null;
  }
}

function renovarSesion() {
  if (!refrescando) {
    manejadores.onRenovacionIniciada?.();
    refrescando = ejecutarRefresh().finally(() => {
      refrescando = null;
      manejadores.onRenovacionFinalizada?.();
    });
  }
  return refrescando;
}

export function renovarSesionApi() {
  if (sesionActiva?.modoDemoLocal && DEMO_LOCAL_ENABLED) {
    return Promise.resolve(sesionActiva);
  }
  return renovarSesion();
}

export async function peticionApi(endpoint, opciones = {}) {
  const ruta = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  if (sesionActiva?.modoDemoLocal && DEMO_LOCAL_ENABLED) {
    return ejecutarSolicitudDemoLocal(ruta, opciones, sesionActiva);
  }
  const url = `${BASE_URL}${ruta}`;
  const omitirRefresh = RUTAS_SIN_REFRESH.has(ruta);

  let { response, data } = await ejecutar(url, opciones, sesionActiva);

  if (response.status === 401 && !omitirRefresh && sesionActiva) {
    const sesionRenovada = await renovarSesion();

    if (sesionRenovada) {
      ({ response, data } = await ejecutar(url, opciones, sesionActiva));
    } else {
      manejadores.onSesionExpirada?.();
    }
  }

  const resultado = normalizarRespuesta(response, data);

  if (resultado.status === 403 && resultado.code !== 'DEBE_CAMBIAR_CLAVE') {
    manejadores.onAccesoDenegado?.({
      code: resultado.code,
      mensaje: resultado.message,
    });
  }

  return resultado;
}

export const api = {
  get: (endpoint, headers) =>
    peticionApi(endpoint, { method: 'GET', headers }),
  post: (endpoint, body, headers) =>
    peticionApi(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
      headers,
    }),
  put: (endpoint, body, headers) =>
    peticionApi(endpoint, {
      method: 'PUT',
      body: JSON.stringify(body),
      headers,
    }),
  patch: (endpoint, body, headers) =>
    peticionApi(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(body),
      headers,
    }),
  delete: (endpoint, headers) =>
    peticionApi(endpoint, { method: 'DELETE', headers }),
};

export default api;
export const get = api.get;
export const post = api.post;
export const put = api.put;
export const patch = api.patch;
export const del = api.delete;
