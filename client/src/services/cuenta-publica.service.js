import { DEMO_LOCAL_ENABLED } from './local-demo.config.js';
import { solicitarCuentaDemoLocal } from './local-demo.service.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

async function enviarSolicitud(ruta, datos) {
  if (DEMO_LOCAL_ENABLED) {
    if (ruta === 'solicitar-cuenta') {
      return solicitarCuentaDemoLocal(datos);
    }
    if (ruta === 'verificar-cuenta') {
      return { ok: true, message: 'Verificación demo completada localmente; no se envió ningún correo.' };
    }
    if (ruta === 'solicitar-restablecimiento' || ruta === 'restablecer-clave') {
      return {
        ok: false,
        message: 'La recuperación por correo no está disponible sin conexión. Puedes crear una cuenta demo local.',
      };
    }
  }

  const response = await fetch(`${API_URL}/api/auth/${ruta}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(datos),
  });
  const data = await response.json();

  if (!response.ok || !data.ok) {
    return {
      ok: false,
      message: data.message || 'No se pudo completar la solicitud.',
    };
  }

  return { ok: true, message: data.message };
}

export function solicitarRestablecimiento(datos) {
  return enviarSolicitud('solicitar-restablecimiento', datos);
}

export function restablecerClave(datos) {
  return enviarSolicitud('restablecer-clave', datos);
}

export function solicitarCuenta(datos) {
  return enviarSolicitud('solicitar-cuenta', datos);
}

export function verificarCorreoCuenta(datos) {
  return enviarSolicitud('verificar-cuenta', datos);
}
