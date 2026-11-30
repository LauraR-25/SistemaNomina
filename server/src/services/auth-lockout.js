export const MAX_INTENTOS = 5;
export const BLOQUEO_MINUTOS = 15;

export function estaBloqueado(bloqueadoHasta, ahora = new Date()) {
  if (!bloqueadoHasta) return false;
  return new Date(bloqueadoHasta).getTime() > new Date(ahora).getTime();
}

export function evaluarIntentoFallido(
  { intentosFallidos = 0, bloqueadoHasta = null },
  ahora = new Date()
) {
  const bloqueoVencido =
    Boolean(bloqueadoHasta) && !estaBloqueado(bloqueadoHasta, ahora);
  const previos = bloqueoVencido ? 0 : Number(intentosFallidos) || 0;
  const nuevosIntentos = previos + 1;
  const debeBloquear = nuevosIntentos >= MAX_INTENTOS;
  const bloqueadoHastaNuevo = debeBloquear
    ? new Date(new Date(ahora).getTime() + BLOQUEO_MINUTOS * 60 * 1000)
    : null;

  return {
    nuevosIntentos,
    debeBloquear,
    bloqueadoHasta: bloqueadoHastaNuevo,
  };
}
