import assert from 'node:assert/strict';
import test from 'node:test';
import { esEstadoValido, validarCredenciales } from './loginForm.model.js';

test('el login requiere username, password y empresa', () => {
  const errores = validarCredenciales({
    username: 'ana',
    password: 'secreta',
  });

  assert.equal(errores.empresa, 'Ingresa el RIF de tu empresa.');
  assert.equal(esEstadoValido(errores), false);
});

test('el login acepta credenciales con empresa informada', () => {
  const errores = validarCredenciales({
    username: 'ana',
    password: 'secreta',
    empresa: 'J-40123456-7',
  });

  assert.equal(esEstadoValido(errores), true);
});
