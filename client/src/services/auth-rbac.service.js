import { DEMO_LOCAL_ENABLED } from './local-demo.config.js';
import {
  autenticarDemoLocal,
  DEMO_LOCAL_CREDENTIALS,
} from './local-demo.service.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export async function enviarLogin({ username, password, empresa }) {
  if (DEMO_LOCAL_ENABLED) {
    return autenticarDemoLocal({
      username,
      password,
      empresa: empresa || DEMO_LOCAL_CREDENTIALS.rif,
    });
  }

  const cuerpo = { username, password };
  if (empresa && empresa.trim()) cuerpo.empresa = empresa.trim();

  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
  });

  const data = await response.json();

  if (!response.ok || !data.ok) {
    return {
      ok: false,
      status: response.status,
      code: data.code || null,
      message: data.message || 'No se pudo iniciar sesión.',
      sesion: null,
    };
  }

  return {
    ok: true,
    status: response.status,
    message: data.message || 'Autenticación exitosa.',
    sesion: data.sesion,
  };
}

export default enviarLogin;
