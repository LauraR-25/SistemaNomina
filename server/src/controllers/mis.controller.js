import { listarAfiliaciones } from '../services/aportes-ley.service.js';
import {
  listarCuentasBancarias,
  obtenerCuentaBancaria,
} from '../services/catalogos-tenant.service.js';
import { obtenerContratoPropio } from '../services/contratos.service.js';
import { obtenerMiPerfil } from '../services/auth-rbac.service.js';
import {
  listarRecibos,
  obtenerRecibo,
} from '../services/nomina-recibos.service.js';
import {
  listarCuotas,
  listarPrestamos,
  obtenerPrestamo,
} from '../services/prestamos.service.js';

function personaSesion(req, res) {
  if (!req.usuario?.persona_id) {
    res.status(404).json({
      ok: false,
      message: 'El usuario no tiene una persona vinculada.',
    });
    return null;
  }
  return req.usuario.persona_id;
}

function empresaSesion(req) {
  return req.usuario?.empresa_id ?? null;
}

export async function getMisPerfil(req, res, next) {
  try {
    res.json({ ok: true, data: await obtenerMiPerfil(req.usuario.id) });
  } catch (error) {
    next(error);
  }
}

export async function getMiContrato(req, res, next) {
  const personaId = personaSesion(req, res);
  if (!personaId) return;
  try {
    const data = await obtenerContratoPropio(personaId, empresaSesion(req));
    if (!data) {
      return res.status(404).json({
        ok: false,
        message: 'No se encontró un contrato para tu usuario.',
      });
    }
    return res.json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function getMisRecibos(req, res, next) {
  const personaId = personaSesion(req, res);
  if (!personaId) return;
  try {
    const data = await listarRecibos(empresaSesion(req), { personaId });
    return res.json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function getMiRecibo(req, res, next) {
  const personaId = personaSesion(req, res);
  if (!personaId) return;
  try {
    const data = await obtenerRecibo(
      req.params.id,
      empresaSesion(req),
      personaId
    );
    return res.json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function getMisPrestamos(req, res, next) {
  const personaId = personaSesion(req, res);
  if (!personaId) return;
  try {
    const data = await listarPrestamos(empresaSesion(req), { personaId });
    return res.json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function getMiPrestamo(req, res, next) {
  const personaId = personaSesion(req, res);
  if (!personaId) return;
  try {
    const data = await obtenerPrestamo(
      req.params.id,
      empresaSesion(req),
      personaId
    );
    if (!data) {
      return res.status(404).json({
        ok: false,
        message: 'El préstamo no fue encontrado.',
      });
    }
    return res.json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function getMisCuotas(req, res, next) {
  const personaId = personaSesion(req, res);
  if (!personaId) return;
  try {
    const prestamo = await obtenerPrestamo(
      req.params.id,
      empresaSesion(req),
      personaId
    );
    if (!prestamo) {
      return res.status(404).json({
        ok: false,
        message: 'El préstamo no fue encontrado.',
      });
    }
    const data = await listarCuotas(req.params.id, empresaSesion(req), {
      personaId,
    });
    return res.json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function getMisCuentasBancarias(req, res, next) {
  const personaId = personaSesion(req, res);
  if (!personaId) return;
  try {
    const data = await listarCuentasBancarias(
      empresaSesion(req),
      personaId
    );
    return res.json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function getMiCuentaBancaria(req, res, next) {
  const personaId = personaSesion(req, res);
  if (!personaId) return;
  try {
    const data = await obtenerCuentaBancaria(
      req.params.id,
      empresaSesion(req),
      personaId
    );
    if (!data) {
      return res.status(404).json({
        ok: false,
        message: 'La cuenta bancaria no fue encontrada.',
      });
    }
    return res.json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function getMisAfiliaciones(req, res, next) {
  const personaId = personaSesion(req, res);
  if (!personaId) return;
  try {
    const data = await listarAfiliaciones(empresaSesion(req), { personaId });
    return res.json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}
