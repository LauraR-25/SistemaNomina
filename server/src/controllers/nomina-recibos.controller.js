import {
  validarConsultaNomina,
  validarConsultaRecibos,
  validarEstadoPeriodo,
  validarPagoRecibo,
  validarPeriodo,
} from '../validators/nomina-recibos.validator.js';
import {
  aprobarPrenomina,
  actualizarPeriodoNomina,
  anularPeriodoNomina,
  calcularPrenomina,
  cambiarEstadoPeriodoNomina,
  crearPeriodoNomina,
  descartarPrenomina,
  listarPeriodosNomina,
  listarRecibos,
  obtenerDashboardNomina,
  obtenerPrenomina,
  obtenerRecibo,
  pagarRecibo,
  procesarNomina,
} from '../services/nomina-recibos.service.js';

function empresaSesion(req) {
  return req.headers['x-empresa-id'] || req.usuario?.empresa_id || null;
}

function usuarioSesion(req) {
  return req.headers['x-usuario-id'] || req.usuario?.id || null;
}

function requerirEmpresaSesion(req, res) {
  const empresaId = empresaSesion(req);
  if (!empresaId) {
    res.status(400).json({ ok: false, message: 'Debes indicar la empresa de la sesión (x-empresa-id).' });
    return null;
  }
  return empresaId;
}

export async function getPeriodosNomina(req, res, next) {
  const validacion = validarConsultaNomina(req.query);
  if (!validacion.valido) {
    return res.status(400).json({ ok: false, message: validacion.errores[0], errores: validacion.errores });
  }
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    res.json({ ok: true, data: await listarPeriodosNomina(empresaId) });
  } catch (err) { next(err); }
}

export async function postPeriodoNomina(req, res, next) {
  const validacion = validarPeriodo(req.body);
  if (!validacion.valido) {
    return res.status(400).json({ ok: false, message: validacion.errores[0], errores: validacion.errores });
  }
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await crearPeriodoNomina(validacion.datos, empresaId, usuarioSesion(req));
    res.status(201).json({ ok: true, message: 'Período creado.', data });
  } catch (err) { next(err); }
}

export async function patchPeriodoNomina(req, res, next) {
  const validacion = validarPeriodo(req.body);
  if (!validacion.valido) {
    return res.status(400).json({ ok: false, message: validacion.errores[0], errores: validacion.errores });
  }
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await actualizarPeriodoNomina(req.params.periodoId, validacion.datos, empresaId);
    res.json({ ok: true, message: 'Período actualizado.', data });
  } catch (err) { next(err); }
}

export async function patchEstadoPeriodoNomina(req, res, next) {
  const validacion = validarEstadoPeriodo(req.body);
  if (!validacion.valido) {
    return res.status(400).json({ ok: false, message: validacion.errores[0], errores: validacion.errores });
  }
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await cambiarEstadoPeriodoNomina(req.params.periodoId, validacion.datos.estado, empresaId, usuarioSesion(req));
    res.json({ ok: true, message: 'Estado del período actualizado.', data });
  } catch (err) { next(err); }
}

export async function deletePeriodoNomina(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await anularPeriodoNomina(req.params.periodoId, empresaId);
    res.json({ ok: true, message: 'Período anulado.', data });
  } catch (err) { next(err); }
}

export async function getPrenomina(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await obtenerPrenomina(req.params.periodoId, empresaId);
    res.json({ ok: true, data });
  } catch (err) { next(err); }
}

export async function postCalcularPrenomina(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await calcularPrenomina({ periodoId: req.params.periodoId, empresaId, usuarioId: usuarioSesion(req) });
    res.status(201).json({ ok: true, message: 'Prenómina calculada.', data });
  } catch (err) { next(err); }
}

export async function postRecalcularPrenomina(req, res, next) {
  return postCalcularPrenomina(req, res, next);
}

export async function patchAprobarPrenomina(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await aprobarPrenomina(req.params.periodoId, empresaId, usuarioSesion(req));
    res.json({ ok: true, message: 'Prenómina aprobada.', data });
  } catch (err) { next(err); }
}

export async function deleteDescartarPrenomina(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await descartarPrenomina(req.params.periodoId, empresaId);
    res.json({ ok: true, message: 'Prenómina descartada.', data });
  } catch (err) { next(err); }
}

export async function postProcesarNomina(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await procesarNomina({ periodoId: req.params.periodoId, empresaId, usuarioId: usuarioSesion(req) });
    res.status(201).json({ ok: true, message: 'Nómina procesada y recibos generados.', data });
  } catch (err) { next(err); }
}

export async function getDashboardNomina(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await obtenerDashboardNomina(empresaId);
    res.json({ ok: true, data });
  } catch (err) { next(err); }
}

export async function getRecibos(req, res, next) {
  const validacion = validarConsultaRecibos(req.query);
  if (!validacion.valido) {
    return res.status(400).json({ ok: false, message: validacion.errores[0], errores: validacion.errores });
  }
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await listarRecibos(empresaId, validacion.datos);
    res.json({ ok: true, data });
  } catch (err) { next(err); }
}

export async function getRecibo(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await obtenerRecibo(req.params.reciboId, empresaId);
    res.json({ ok: true, data });
  } catch (err) { next(err); }
}

export async function patchPagarRecibo(req, res, next) {
  const validacion = validarPagoRecibo(req.body);
  if (!validacion.valido) {
    return res.status(400).json({ ok: false, message: validacion.errores[0], errores: validacion.errores });
  }
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await pagarRecibo({
      reciboId: req.params.reciboId,
      empresaId,
      usuarioId: usuarioSesion(req),
      datos: validacion.datos,
    });
    res.json({ ok: true, message: 'Recibo marcado como pagado.', data });
  } catch (err) { next(err); }
}
