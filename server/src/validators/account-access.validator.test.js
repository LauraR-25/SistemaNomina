import assert from 'node:assert/strict';
import test from 'node:test';
import {
  validarRestablecimientoClave,
  validarSolicitudCuenta,
  validarSolicitudRestablecimiento,
  validarVerificacionCorreoCuenta,
} from './auth-rbac.validator.js';

test('normaliza la solicitud de cuenta y exige confirmación de contraseña', () => {
  const validacion = validarSolicitudCuenta({
    empresa: ' j-40123456-7 ',
    cedula: ' v-123 ',
    username: ' Ana ',
    email: ' ANA@EXAMPLE.COM ',
    password: 'ClaveSegura1',
    confirmar: 'ClaveSegura1',
  });

  assert.equal(validacion.valido, true);
  assert.equal(validacion.datos.empresa, 'J-40123456-7');
  assert.equal(validacion.datos.username, 'ana');
  assert.equal(validacion.datos.email, 'ana@example.com');
  assert.equal('confirmar' in validacion.datos, false);

  const sinConfirmar = validarSolicitudCuenta({
    empresa: 'J-40123456-7',
    cedula: 'V-123',
    username: 'ana',
    email: 'ana@example.com',
    password: 'ClaveSegura1',
  });
  assert.equal(sinConfirmar.valido, false);
  assert.match(sinConfirmar.errores.join(' '), /confirmación/i);
});

test('la recuperación valida los tres identificadores y normaliza el RIF', () => {
  const validacion = validarSolicitudRestablecimiento({
    empresa: ' j-40123456-7 ',
    username: ' Ana ',
    email: ' ANA@EXAMPLE.COM ',
  });

  assert.equal(validacion.valido, true);
  assert.deepEqual(validacion.datos, {
    empresa: 'J-40123456-7',
    username: 'ana',
    email: 'ana@example.com',
  });
});

test('el restablecimiento rechaza tokens cortos y contraseñas que no coinciden', () => {
  const validacion = validarRestablecimientoClave({
    token: 'corto',
    nueva: 'ClaveSegura1',
    confirmar: 'ClaveSegura2',
  });

  assert.equal(validacion.valido, false);
  assert.match(validacion.errores.join(' '), /enlace/i);
  assert.match(validacion.errores.join(' '), /no coincide/i);
});

test('la contraseña no puede superar el límite de bytes de bcrypt', () => {
  const validacion = validarSolicitudCuenta({
    empresa: 'J-40123456-7',
    cedula: 'V-123',
    username: 'ana',
    email: 'ana@example.com',
    password: `A${'é'.repeat(36)}1`,
    confirmar: `A${'é'.repeat(36)}1`,
  });

  assert.equal(validacion.valido, false);
  assert.match(validacion.errores.join(' '), /72 bytes/i);
});

test('la verificación de correo requiere un token con longitud válida', () => {
  assert.equal(
    validarVerificacionCorreoCuenta({ token: 'token-valido-de-prueba-largo' }).valido,
    false
  );
  assert.equal(
    validarVerificacionCorreoCuenta({ token: 'a'.repeat(43) }).valido,
    true
  );
});
