import { verificarSesionFirmada } from './session-auth.middleware.js';

export async function verificarAutenticacion(req, res, next) {
  return verificarSesionFirmada(req, res, next);
}
