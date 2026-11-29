import {
  validarActualizarAfiliacion,
  validarActualizarParametro,
  validarConsultaAfiliaciones,
  validarCrearAfiliacion,
  validarCrearParametro,
} from '../validators/aportes-ley.validator.js';
import {
  actualizarAfiliacion,
  actualizarParametroAporte,
  crearAfiliacion,
  crearParametroAporte,
  eliminarAfiliacion,
  listarAfiliaciones,
  listarParametrosAporte,
  listarTiposAporte,
  obtenerAfiliacion,
} from '../services/aportes-ley.service.js';

function empresaSesion(req) {
  return req.headers['x-empresa-id'] || req.usuario?.empresa_id || null;
}

function requerirEmpresaSesion(req, res) {
  const empresaId = empresaSesion(req);
  if (!empresaId) {
    res.status(400).json({
      ok: false,
      message: 'Debes indicar la empresa de la sesión (x-empresa-id).',
    });
    return null;
  }
  return empresaId;
}

function bad(res, validacion) {
  return res.status(400).json({
    ok: false,
    message: validacion.errores[0],
    errores: validacion.errores,
  });
}

export async function getTiposAporte(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    res.json({ ok: true, data: await listarTiposAporte() });
  } catch (err) {
    next(err);
  }
}

export async function getParametrosAporte(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    res.json({ ok: true, data: await listarParametrosAporte(empresaId) });
  } catch (err) {
    next(err);
  }
}

export async function postParametroAporte(req, res, next) {
  const validacion = validarCrearParametro(req.body);
  if (!validacion.valido) return bad(res, validacion);

  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await crearParametroAporte(validacion.datos, empresaId);
    res.status(201).json({ ok: true, message: 'Parámetro creado.', data });
  } catch (err) {
    next(err);
  }
}

export async function patchParametroAporte(req, res, next) {
  const validacion = validarActualizarParametro(req.body);
  if (!validacion.valido) return bad(res, validacion);

  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await actualizarParametroAporte(req.params.id, validacion.datos, empresaId);
    res.json({ ok: true, message: 'Parámetro actualizado.', data });
  } catch (err) {
    next(err);
  }
}

export async function getAfiliaciones(req, res, next) {
  const validacion = validarConsultaAfiliaciones(req.query);
  if (!validacion.valido) return bad(res, validacion);

  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    res.json({ ok: true, data: await listarAfiliaciones(empresaId, validacion.datos) });
  } catch (err) {
    next(err);
  }
}

export async function postAfiliacion(req, res, next) {
  const validacion = validarCrearAfiliacion(req.body);
  if (!validacion.valido) return bad(res, validacion);

  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await crearAfiliacion(validacion.datos, empresaId);
    res.status(201).json({ ok: true, message: 'Afiliación registrada.', data });
  } catch (err) {
    next(err);
  }
}

export async function patchAfiliacion(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const actual = await obtenerAfiliacion(req.params.id, empresaId);
    if (!actual) {
      return res.status(404).json({ ok: false, message: 'La afiliación no fue encontrada.' });
    }

    const validacion = validarActualizarAfiliacion(req.body, actual);
    if (!validacion.valido) return bad(res, validacion);

    const data = await actualizarAfiliacion(req.params.id, validacion.datos, empresaId);
    res.json({ ok: true, message: 'Afiliación actualizada.', data });
  } catch (err) {
    next(err);
  }
}

export async function deleteAfiliacion(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await eliminarAfiliacion(req.params.id, empresaId);
    res.json({ ok: true, message: 'Afiliación eliminada.', data });
  } catch (err) {
    next(err);
  }
}
