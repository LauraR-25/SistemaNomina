const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

async function enviarSolicitud(ruta, datos) {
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
