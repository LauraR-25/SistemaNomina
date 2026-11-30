import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BLOQUEO_MINUTOS,
  MAX_INTENTOS,
  estaBloqueado,
  evaluarIntentoFallido,
} from './auth-lockout.js';

const AHORA = new Date('2026-01-01T12:00:00.000Z');

test('el primer intento fallido suma uno y no bloquea', () => {
  const resultado = evaluarIntentoFallido(
    { intentosFallidos: 0, bloqueadoHasta: null },
    AHORA
  );

  assert.equal(resultado.nuevosIntentos, 1);
  assert.equal(resultado.debeBloquear, false);
  assert.equal(resultado.bloqueadoHasta, null);
});

test('el quinto intento fallido bloquea durante 15 minutos', () => {
  const resultado = evaluarIntentoFallido(
    { intentosFallidos: MAX_INTENTOS - 1, bloqueadoHasta: null },
    AHORA
  );

  assert.equal(resultado.nuevosIntentos, MAX_INTENTOS);
  assert.equal(resultado.debeBloquear, true);
  assert.equal(
    resultado.bloqueadoHasta.getTime(),
    AHORA.getTime() + BLOQUEO_MINUTOS * 60 * 1000
  );
});

test('estaBloqueado respeta la hora de desbloqueo', () => {
  const bloqueadoHasta = new Date(AHORA.getTime() + 60 * 1000);
  const despues = new Date(AHORA.getTime() + 2 * 60 * 1000);

  assert.equal(estaBloqueado(bloqueadoHasta, AHORA), true);
  assert.equal(estaBloqueado(bloqueadoHasta, despues), false);
  assert.equal(estaBloqueado(null, AHORA), false);
});

test('al vencer el bloqueo el contador de intentos se reinicia', () => {
  const bloqueoVencido = new Date(AHORA.getTime() - 60 * 1000);
  const resultado = evaluarIntentoFallido(
    { intentosFallidos: MAX_INTENTOS, bloqueadoHasta: bloqueoVencido },
    AHORA
  );

  assert.equal(resultado.nuevosIntentos, 1);
  assert.equal(resultado.debeBloquear, false);
  assert.equal(resultado.bloqueadoHasta, null);
});
