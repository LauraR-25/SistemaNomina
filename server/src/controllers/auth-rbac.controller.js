import {
  autenticarUsuario,
  cambiarClaveUsuario,
  cerrarSesion,
  obtenerMiPerfil,
  renovarSesion,
} from '../services/auth-rbac.service.js';
import {
  confirmarCorreoCuenta,
  restablecerConToken,
  solicitarCuenta,
  solicitarRestablecimiento,
} from '../services/account-access.service.js';
import {
  validarCambioClave,
  validarLogin,
  validarRestablecimientoClave,
  validarSolicitudCuenta,
  validarSolicitudRestablecimiento,
  validarVerificacionCorreoCuenta,
} from '../validators/auth-rbac.validator.js';
import { NOMBRE_COOKIE } from '../services/refresh-token.service.js';
import {
  opcionesCookieBase,
  opcionesCookieRefresh,
} from '../utils/cookies.js';

function datosCliente(req) {
  return {
    ip: req.ip || null,
    userAgent: req.headers['user-agent'] || null,
  };
}

function aplicarCookieSesion(res, refresh) {
  if (!refresh?.token) return;
  res.cookie(NOMBRE_COOKIE, refresh.token, opcionesCookieRefresh());
}

function limpiarCookieSesion(res) {
  res.clearCookie(NOMBRE_COOKIE, opcionesCookieBase());
}

export async function login(req, res, next) {
  const validacion = validarLogin(req.body);
  if (!validacion.valido) {
    return res.status(400).json({
      ok: false,
      message: validacion.errores[0],
      errores: validacion.errores,
    });
  }

  try {
    const resultado = await autenticarUsuario({
      ...validacion.datos,
      ...datosCliente(req),
    });

    if (!resultado.ok) {
      return res.status(resultado.status).json({
        ok: false,
        code: resultado.code ?? null,
        message: resultado.message,
      });
    }

    aplicarCookieSesion(res, resultado.refresh);

    return res.status(200).json({
      ok: true,
      message: resultado.message,
      sesion: resultado.sesion,
    });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req, res, next) {
  const token = req.cookies?.[NOMBRE_COOKIE];

  if (!token) {
    limpiarCookieSesion(res);
    return res.status(401).json({
      ok: false,
      code: 'SIN_REFRESH',
      message: 'No hay una sesión activa. Vuelve a iniciar sesión.',
    });
  }

  try {
    const resultado = await renovarSesion(token, datosCliente(req));

    if (!resultado.ok) {
      limpiarCookieSesion(res);
      return res.status(resultado.status).json({
        ok: false,
        code: resultado.code,
        message: resultado.message,
      });
    }

    aplicarCookieSesion(res, resultado.refresh);

    return res.status(200).json({
      ok: true,
      message: resultado.message,
      sesion: resultado.sesion,
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req, res, next) {
  try {
    const token = req.cookies?.[NOMBRE_COOKIE];
    if (token) await cerrarSesion(token);
    limpiarCookieSesion(res);

    return res.status(200).json({
      ok: true,
      message: 'Sesión cerrada.',
    });
  } catch (err) {
    next(err);
  }
}

export function getSesionActual(req, res) {
  res.json({
    ok: true,
    data: {
      usuario: req.usuario,
      empresaId: req.usuario?.empresa_id ?? null,
    },
  });
}

export async function postCambiarClave(req, res, next) {
  const validacion = validarCambioClave(req.body);
  if (!validacion.valido) {
    return res.status(400).json({
      ok: false,
      message: validacion.errores[0],
      errores: validacion.errores,
    });
  }

  try {
    const resultado = await cambiarClaveUsuario(
      req.usuario.id,
      validacion.datos,
      datosCliente(req)
    );

    aplicarCookieSesion(res, resultado.refresh);

    return res.status(200).json({
      ok: true,
      message: 'Clave actualizada correctamente.',
      sesion: resultado.sesion,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMiPerfil(req, res, next) {
  try {
    const data = await obtenerMiPerfil(req.usuario.id);
    res.json({ ok: true, data });
  } catch (err) {
    next(err);
  }
}

export async function postSolicitudRestablecimiento(req, res, next) {
  const validacion = validarSolicitudRestablecimiento(req.body);
  if (!validacion.valido) {
    return res.status(400).json({
      ok: false,
      message: validacion.errores[0],
      errores: validacion.errores,
    });
  }

  try {
    const data = await solicitarRestablecimiento({
      ...validacion.datos,
      ip: req.ip || null,
    });
    return res.status(200).json({ ok: true, ...data });
  } catch (err) {
    next(err);
  }
}

export async function postRestablecimientoClave(req, res, next) {
  const validacion = validarRestablecimientoClave(req.body);
  if (!validacion.valido) {
    return res.status(400).json({
      ok: false,
      message: validacion.errores[0],
      errores: validacion.errores,
    });
  }

  try {
    const data = await restablecerConToken(validacion.datos);
    return res.status(200).json({ ok: true, ...data });
  } catch (err) {
    next(err);
  }
}

export async function postSolicitudCuenta(req, res, next) {
  const validacion = validarSolicitudCuenta(req.body);
  if (!validacion.valido) {
    return res.status(400).json({
      ok: false,
      message: validacion.errores[0],
      errores: validacion.errores,
    });
  }

  try {
    const data = await solicitarCuenta({
      ...validacion.datos,
      ip: req.ip || null,
    });
    return res.status(202).json({ ok: true, ...data });
  } catch (err) {
    next(err);
  }
}

export async function postVerificacionCorreoCuenta(req, res, next) {
  const validacion = validarVerificacionCorreoCuenta(req.body);
  if (!validacion.valido) {
    return res.status(400).json({
      ok: false,
      message: validacion.errores[0],
      errores: validacion.errores,
    });
  }

  try {
    const data = await confirmarCorreoCuenta(validacion.datos);
    return res.status(200).json({ ok: true, ...data });
  } catch (err) {
    next(err);
  }
}
