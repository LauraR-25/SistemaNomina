import crypto from 'node:crypto';

const DURACION_ACCESO_DEFECTO = 900;

function secreto() {
  const valor = process.env.AUTH_SECRET;
  if (!valor || valor.length < 32 || /^(?:replace|cambia-esta-clave)/i.test(valor)) {
    throw new Error(
      'AUTH_SECRET debe configurarse con un secreto aleatorio de al menos 32 caracteres.'
    );
  }
  return valor;
}

function base64urlJson(valor) {
  return Buffer.from(JSON.stringify(valor), 'utf8').toString('base64url');
}

function decodificarBase64url(valor) {
  return JSON.parse(Buffer.from(valor, 'base64url').toString('utf8'));
}

function firmar(cadena) {
  return crypto.createHmac('sha256', secreto()).update(cadena).digest('base64url');
}

export function duracionTokenSesion() {
  const valor = Number(process.env.AUTH_ACCESS_TTL_SECONDS);
  return Number.isFinite(valor) && valor > 0
    ? Math.floor(valor)
    : DURACION_ACCESO_DEFECTO;
}

export function crearTokenSesion(payload = {}) {
  const ahora = Math.floor(Date.now() / 1000);
  const cabecera = base64urlJson({ alg: 'HS256', typ: 'JWT' });
  const cuerpo = base64urlJson({
    sub: String(payload.usuarioId),
    empresaId: String(payload.empresaId),
    typ: 'access',
    iat: ahora,
    exp: ahora + duracionTokenSesion(),
  });
  const firma = firmar(`${cabecera}.${cuerpo}`);
  return `${cabecera}.${cuerpo}.${firma}`;
}

export function verificarTokenSesion(token) {
  if (!token || typeof token !== 'string') return null;
  const partes = token.split('.');
  if (partes.length !== 3) return null;

  const [cabecera, cuerpo, firmaRecibida] = partes;
  const firmaEsperada = firmar(`${cabecera}.${cuerpo}`);
  const recibidaBuffer = Buffer.from(firmaRecibida);
  const esperadaBuffer = Buffer.from(firmaEsperada);
  if (recibidaBuffer.length !== esperadaBuffer.length) return null;
  if (!crypto.timingSafeEqual(recibidaBuffer, esperadaBuffer)) return null;

  try {
    const encabezado = decodificarBase64url(cabecera);
    if (encabezado.alg !== 'HS256') return null;

    const contenido = decodificarBase64url(cuerpo);
    const ahora = Math.floor(Date.now() / 1000);
    if (!contenido.sub || !contenido.empresaId) return null;
    if (contenido.typ !== 'access') return null;
    if (!Number.isInteger(contenido.exp) || contenido.exp <= ahora) return null;
    return contenido;
  } catch {
    return null;
  }
}
