import nodemailer from 'nodemailer';

function fallar(mensaje) {
  const error = new Error(mensaje);
  error.status = 503;
  return error;
}

export function configuracionCorreo(env = process.env) {
  const host = env.SMTP_HOST?.trim();
  const port = Number(env.SMTP_PORT || 587);
  const user = env.SMTP_USER?.trim();
  const pass = env.SMTP_PASS;
  const from = env.SMTP_FROM?.trim() || user;

  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !from) {
    return null;
  }
  if (Boolean(user) !== Boolean(pass)) return null;

  return {
    host,
    port,
    secure: String(env.SMTP_SECURE).toLowerCase() === 'true',
    from,
    auth: user ? { user, pass } : undefined,
  };
}

export function urlRestablecimiento(token, env = process.env) {
  const base = (env.PUBLIC_APP_URL || env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')[0]
    .trim();
  const url = new URL('/', base);
  url.searchParams.set('restablecer', token);
  return url.toString();
}

export function urlVerificacionCuenta(token, env = process.env) {
  const base = (env.PUBLIC_APP_URL || env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')[0]
    .trim();
  const url = new URL('/', base);
  url.searchParams.set('verificar-cuenta', token);
  return url.toString();
}

export async function enviarCorreo({ to, subject, text, html }, env = process.env) {
  const config = configuracionCorreo(env);
  if (!config) {
    throw fallar('El envío de correo no está configurado. Contacta al administrador.');
  }

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.auth,
  });

  return transporter.sendMail({
    from: config.from,
    to,
    subject,
    text,
    html,
  });
}

export async function enviarEnlaceRestablecimiento(
  { to, token, minutos },
  env = process.env
) {
  const enlace = urlRestablecimiento(token, env);
  const texto = [
    'Recibimos una solicitud para restablecer tu contraseña.',
    `Abre este enlace dentro de ${minutos} minutos:`,
    enlace,
    'Si no solicitaste el cambio, ignora este mensaje.',
  ].join('\n\n');

  return enviarCorreo({
    to,
    subject: 'Restablece tu contraseña de Nómina',
    text: texto,
    html: `<p>Recibimos una solicitud para restablecer tu contraseña.</p><p><a href="${enlace}">Crear una contraseña nueva</a></p><p>El enlace vence en ${minutos} minutos. Si no solicitaste el cambio, ignora este mensaje.</p>`,
  }, env);
}

export async function enviarEnlaceVerificacionCuenta(
  { to, token, minutos },
  env = process.env
) {
  const enlace = urlVerificacionCuenta(token, env);
  const texto = [
    'Recibimos una solicitud para crear una cuenta de acceso.',
    `Confirma tu correo dentro de ${minutos} minutos para enviar la solicitud a revisión:`,
    enlace,
    'Si no solicitaste esta cuenta, ignora este mensaje.',
  ].join('\n\n');

  return enviarCorreo({
    to,
    subject: 'Verifica tu correo para solicitar acceso a Nómina',
    text: texto,
    html: `<p>Recibimos una solicitud para crear una cuenta de acceso.</p><p><a href="${enlace}">Verificar mi correo</a></p><p>El enlace vence en ${minutos} minutos. Si no solicitaste esta cuenta, ignora este mensaje.</p>`,
  }, env);
}
