import {
  validarActualizarCuota,
  validarAnularPrestamo,
  validarConsultaCuotas,
  validarConsultaPrestamos,
  validarCrearPrestamo,
} from '../validators/prestamos.validator.js';
import {
  actualizarCuota,
  aprobarPrestamo,
  anularPrestamo,
  crearPrestamo,
  listarCuotas,
  listarPrestamos,
  obtenerCuota,
  obtenerPrestamo,
} from '../services/prestamos.service.js';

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

export async function getPrestamos(req, res, next) {
  const validacion = validarConsultaPrestamos(req.query);
  if (!validacion.valido) return bad(res, validacion);

  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    res.json({ ok: true, data: await listarPrestamos(empresaId, validacion.datos) });
  } catch (err) {
    next(err);
  }
}

export async function getPrestamo(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await obtenerPrestamo(req.params.id, empresaId);
    if (!data) {
      return res.status(404).json({ ok: false, message: 'El préstamo no fue encontrado.' });
    }
    res.json({ ok: true, data });
  } catch (err) {
    next(err);
  }
}

export async function postPrestamo(req, res, next) {
  const validacion = validarCrearPrestamo(req.body);
  if (!validacion.valido) return bad(res, validacion);

  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await crearPrestamo(validacion.datos, empresaId);
    res.status(201).json({ ok: true, message: 'Préstamo y cuotas creados.', data });
  } catch (err) {
    next(err);
  }
}

export async function patchPrestamo(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const actual = await obtenerPrestamo(req.params.id, empresaId);
    if (!actual) {
      return res.status(404).json({ ok: false, message: 'El préstamo no fue encontrado.' });
    }

    const validacion = validarAnularPrestamo(req.body, actual);
    if (!validacion.valido) return bad(res, validacion);

    const data = await anularPrestamo(req.params.id, empresaId);
    res.json({ ok: true, message: 'Préstamo anulado.', data });
  } catch (err) {
    next(err);
  }
}

export async function patchAprobarPrestamo(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await aprobarPrestamo(req.params.id, empresaId);
    res.json({ ok: true, message: 'Préstamo aprobado.', data });
  } catch (err) {
    next(err);
  }
}

export async function getCuotas(req, res, next) {
  const validacion = validarConsultaCuotas(req.query);
  if (!validacion.valido) return bad(res, validacion);

  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    res.json({
      ok: true,
      data: await listarCuotas(req.params.id, empresaId, validacion.datos),
    });
  } catch (err) {
    next(err);
  }
}

export async function patchCuota(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const actual = await obtenerCuota(req.params.id, empresaId);
    if (!actual) {
      return res.status(404).json({ ok: false, message: 'La cuota no fue encontrada.' });
    }

    const validacion = validarActualizarCuota(req.body, actual);
    if (!validacion.valido) return bad(res, validacion);

    const data = await actualizarCuota(req.params.id, validacion.datos, empresaId);
    res.json({ ok: true, message: 'Cuota actualizada.', data });
  } catch (err) {
    next(err);
  }
}
