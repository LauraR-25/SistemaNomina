import assert from 'node:assert/strict';
import test from 'node:test';
import { validarCambioClave, validarLogin } from './auth-rbac.validator.js';

test('el login exige usuario, clave y empresa', () => {
  const resultado = validarLogin({ username: '  ', password: '' });

  assert.equal(resultado.valido, false);
  assert.equal(resultado.errores.length, 3);
});

test('el login normaliza el usuario y el RIF de empresa', () => {
  const resultado = validarLogin({
    username: '  ana ',
    password: 'secreta',
    empresa: ' J-40123456-7 ',
  });

  assert.equal(resultado.valido, true);
  assert.equal(resultado.datos.username, 'ana');
  assert.equal(resultado.datos.empresaRif, 'J-40123456-7');
});

test('el login exige un RIF o el identificador de empresa', () => {
  const resultado = validarLogin({ username: 'ana', password: 'secreta' });

  assert.equal(resultado.valido, false);
  assert.equal(resultado.datos.empresaId, null);
  assert.equal(resultado.datos.empresaRif, null);

  const conId = validarLogin({
    username: 'ana',
    password: 'secreta',
    empresaId: ' empresa-id ',
  });
  assert.equal(conId.valido, true);
  assert.equal(conId.datos.empresaId, 'empresa-id');
});

test('el cambio de clave aplica la política mínima', () => {
  const corta = validarCambioClave({ actual: 'a', nueva: 'abc' });
  assert.equal(corta.valido, false);

  const sinMayuscula = validarCambioClave({ actual: 'a', nueva: 'abcdefg1' });
  assert.equal(sinMayuscula.valido, false);

  const sinNumero = validarCambioClave({ actual: 'a', nueva: 'Abcdefgh' });
  assert.equal(sinNumero.valido, false);

  const valida = validarCambioClave({ actual: 'a', nueva: 'Abcdefg1' });
  assert.equal(valida.valido, true);
});

test('el cambio de clave exige que la confirmación coincida', () => {
  const resultado = validarCambioClave({
    actual: 'a',
    nueva: 'Abcdefg1',
    confirmar: 'Abcdefg2',
  });

  assert.equal(resultado.valido, false);
  assert.match(resultado.errores.join(' '), /no coincide/i);
});
