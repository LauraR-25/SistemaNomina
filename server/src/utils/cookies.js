import { duracionRefreshSegundos } from '../services/refresh-token.service.js';

export function middlewareCookies(req, res, next) {
  req.cookies = leerCookies(req.headers.cookie);
  next();
}

export function leerCookies(encabezado) {
  const resultado = {};
  if (!encabezado || typeof encabezado !== 'string') return resultado;

  for (const parte of encabezado.split(';')) {
    const indice = parte.indexOf('=');
    if (indice === -1) continue;
    const nombre = parte.slice(0, indice).trim();
    const valor = parte.slice(indice + 1).trim();
    if (!nombre) continue;
    try {
      resultado[nombre] = decodeURIComponent(valor);
    } catch {
      resultado[nombre] = valor;
    }
  }

  return resultado;
}

export function opcionesCookieRefresh() {
  const produccion = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    sameSite: produccion ? 'none' : 'lax',
    secure: produccion,
    path: '/api/auth',
    maxAge: duracionRefreshSegundos() * 1000,
  };
}

export function opcionesCookieBase() {
  const { maxAge, ...resto } = opcionesCookieRefresh();
  return resto;
}
