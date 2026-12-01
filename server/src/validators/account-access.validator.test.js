import assert from 'node:assert/strict';
import test from 'node:test';
import {
  validarRestablecimientoClave,
  validarSolicitudCuenta,
  validarSolicitudRestablecimiento,
  validarVerificacionCorreoCuenta,
} from './auth-rbac.validator.js';

test('la solicitud de cuenta requiere cédula, correo, usuario y contraseña nueva', () => {
  const validacion = validarSolicitudCuenta({
    cedula: ' v-123 ',
    username: ' Ana ',
    email: ' ANA@EXAMPLE.COM ',
    password: 'ClaveSegura1',
  });

  assert.equal(validacion.valido, true);
  assert.equal(validacion.datos.cedula, 'V-123');
  assert.equal(validacion.datos.username, 'ana');
  assert.equal(validacion.datos.email, 'ana@example.com');
  assert.equal('confirmar' in validacion.datos, false);
});

test('la recuperación valida usuario y correo sin pedir RIF', () => {
  const validacion = validarSolicitudRestablecimiento({
    username: ' Ana ',
    email: ' ANA@EXAMPLE.COM ',
  });

  assert.equal(validacion.valido, true);
  assert.deepEqual(validacion.datos, {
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
    cedula: 'V-123',
    username: 'ana',
    email: 'ana@example.com',
    password: `A${'é'.repeat(36)}1`,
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
