import crypto from 'node:crypto';

const DURACION_SEGUNDOS = Number(process.env.AUTH_TOKEN_TTL_SECONDS || 28800);

function secreto() {
  const valor = process.env.AUTH_SECRET;
  if (!valor || valor.length < 32 || /^(?:replace|cambia-esta-clave)/i.test(valor)) {
    throw new Error(
      'AUTH_SECRET debe configurarse con un secreto aleatorio de al menos 32 caracteres.'
    );
  }
  return valor;
}

function base64url(valor) {
  return Buffer.from(valor, 'utf8').toString('base64url');
}

function decodificarBase64url(valor) {
  return Buffer.from(valor, 'base64url').toString('utf8');
}

function firma(cadena) {
  return crypto.createHmac('sha256', secreto()).update(cadena).digest('base64url');
}

export function crearTokenSesion(payload = {}) {
  const ahora = Math.floor(Date.now() / 1000);
  const exp = ahora + (Number.isFinite(DURACION_SEGUNDOS) && DURACION_SEGUNDOS > 0
    ? DURACION_SEGUNDOS
    : 28800);
  const contenido = {
    sub: String(payload.usuarioId),
    empresaId: String(payload.empresaId),
    iat: ahora,
    exp,
  };
  const cuerpo = base64url(JSON.stringify(contenido));
  return `${cuerpo}.${firma(cuerpo)}`;
}

export function verificarTokenSesion(token) {
  if (!token || typeof token !== 'string') return null;
  const partes = token.split('.');
  if (partes.length !== 2) return null;

  const [cuerpo, firmaRecibida] = partes;
  const firmaEsperada = firma(cuerpo);
  const recibidaBuffer = Buffer.from(firmaRecibida);
  const esperadaBuffer = Buffer.from(firmaEsperada);
  if (recibidaBuffer.length !== esperadaBuffer.length) return null;
  if (!crypto.timingSafeEqual(recibidaBuffer, esperadaBuffer)) return null;

  try {
    const contenido = JSON.parse(decodificarBase64url(cuerpo));
    const ahora = Math.floor(Date.now() / 1000);
    if (!contenido.sub || !contenido.empresaId) return null;
    if (!Number.isInteger(contenido.exp) || contenido.exp <= ahora) return null;
    return contenido;
  } catch {
    return null;
  }
}

export function duracionTokenSesion() {
  return Number.isFinite(DURACION_SEGUNDOS) && DURACION_SEGUNDOS > 0
    ? DURACION_SEGUNDOS
    : 28800;
}
