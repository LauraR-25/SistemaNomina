import {
  validarActualizarNovedad,
  validarActualizarRegistroHoras,
  validarCambiarEstadoNovedad,
  validarCambiarEstadoRegistroHoras,
  validarConsultaNovedades,
  validarConsultaRegistroHoras,
  validarCrearNovedad,
  validarCrearRegistroHoras,
} from '../validators/novedades-horas.validator.js';
import {
  actualizarNovedad,
  actualizarRegistroHoras,
  cambiarEstadoNovedad,
  cambiarEstadoRegistroHoras,
  crearNovedad,
  crearRegistroHoras,
  eliminarNovedad,
  eliminarRegistroHoras,
  listarNovedades,
  listarRegistrosHoras,
  obtenerNovedad,
  obtenerRegistroHoras,
} from '../services/novedades-horas.service.js';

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

function usuarioSesion(req) {
  return req.headers['x-usuario-id'] || req.usuario?.id || null;
}

function bad(res, validacion) {
  return res.status(400).json({
    ok: false,
    message: validacion.errores[0],
    errores: validacion.errores,
  });
}

export async function getNovedades(req, res, next) {
  const validacion = validarConsultaNovedades(req.query);
  if (!validacion.valido) return bad(res, validacion);

  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    res.json({ ok: true, data: await listarNovedades(empresaId, validacion.datos) });
  } catch (err) {
    next(err);
  }
}

export async function postNovedad(req, res, next) {
  const validacion = validarCrearNovedad(req.body);
  if (!validacion.valido) return bad(res, validacion);

  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await crearNovedad(validacion.datos, {
      empresaId,
      usuarioId: usuarioSesion(req),
    });
    res.status(201).json({ ok: true, message: 'Novedad registrada.', data });
  } catch (err) {
    next(err);
  }
}

export async function getNovedad(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await obtenerNovedad(req.params.id, empresaId);
    if (!data) {
      return res.status(404).json({ ok: false, message: 'La novedad no fue encontrada.' });
    }
    res.json({ ok: true, data });
  } catch (err) {
    next(err);
  }
}

export async function patchNovedad(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const actual = await obtenerNovedad(req.params.id, empresaId);
    if (!actual) {
      return res.status(404).json({ ok: false, message: 'La novedad no fue encontrada.' });
    }

    const validacion = validarActualizarNovedad(req.body, actual);
    if (!validacion.valido) return bad(res, validacion);

    const data = await actualizarNovedad(req.params.id, validacion.datos, { empresaId });
    res.json({ ok: true, message: 'Novedad actualizada.', data });
  } catch (err) {
    next(err);
  }
}

export async function patchEstadoNovedad(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const actual = await obtenerNovedad(req.params.id, empresaId);
    if (!actual) {
      return res.status(404).json({ ok: false, message: 'La novedad no fue encontrada.' });
    }

    const validacion = validarCambiarEstadoNovedad(req.body, actual);
    if (!validacion.valido) return bad(res, validacion);

    const data = await cambiarEstadoNovedad(req.params.id, validacion.datos.estado, {
      empresaId,
      usuarioId: usuarioSesion(req),
    });
    res.json({ ok: true, message: 'Estado de la novedad actualizado.', data });
  } catch (err) {
    next(err);
  }
}

export async function deleteNovedad(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await eliminarNovedad(req.params.id, empresaId);
    res.json({ ok: true, message: 'Novedad eliminada.', data });
  } catch (err) {
    next(err);
  }
}

export async function getRegistrosHoras(req, res, next) {
  const validacion = validarConsultaRegistroHoras(req.query);
  if (!validacion.valido) return bad(res, validacion);

  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    res.json({ ok: true, data: await listarRegistrosHoras(empresaId, validacion.datos) });
  } catch (err) {
    next(err);
  }
}

export async function postRegistroHoras(req, res, next) {
  const validacion = validarCrearRegistroHoras(req.body);
  if (!validacion.valido) return bad(res, validacion);

  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await crearRegistroHoras(validacion.datos, {
      empresaId,
      usuarioId: usuarioSesion(req),
    });
    res.status(201).json({ ok: true, message: 'Registro de horas creado.', data });
  } catch (err) {
    next(err);
  }
}

export async function getRegistroHoras(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await obtenerRegistroHoras(req.params.id, empresaId);
    if (!data) {
      return res.status(404).json({ ok: false, message: 'El registro de horas no fue encontrado.' });
    }
    res.json({ ok: true, data });
  } catch (err) {
    next(err);
  }
}

export async function patchRegistroHoras(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const actual = await obtenerRegistroHoras(req.params.id, empresaId);
    if (!actual) {
      return res.status(404).json({ ok: false, message: 'El registro de horas no fue encontrado.' });
    }

    const validacion = validarActualizarRegistroHoras(req.body, actual);
    if (!validacion.valido) return bad(res, validacion);

    const data = await actualizarRegistroHoras(req.params.id, validacion.datos, { empresaId });
    res.json({ ok: true, message: 'Registro de horas actualizado.', data });
  } catch (err) {
    next(err);
  }
}

export async function patchEstadoRegistroHoras(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const actual = await obtenerRegistroHoras(req.params.id, empresaId);
    if (!actual) {
      return res.status(404).json({ ok: false, message: 'El registro de horas no fue encontrado.' });
    }

    const validacion = validarCambiarEstadoRegistroHoras(req.body, actual);
    if (!validacion.valido) return bad(res, validacion);

    const data = await cambiarEstadoRegistroHoras(req.params.id, validacion.datos.estado, {
      empresaId,
      usuarioId: usuarioSesion(req),
    });
    res.json({ ok: true, message: 'Estado del registro actualizado.', data });
  } catch (err) {
    next(err);
  }
}

export async function deleteRegistroHoras(req, res, next) {
  try {
    const empresaId = requerirEmpresaSesion(req, res);
    if (!empresaId) return;
    const data = await eliminarRegistroHoras(req.params.id, empresaId);
    res.json({ ok: true, message: 'Registro de horas eliminado.', data });
  } catch (err) {
    next(err);
  }
}
