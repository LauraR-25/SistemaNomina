import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calcularAportesLey,
  calcularHoras,
  calcularNetoPagar,
  calcularSalarioPeriodo,
  calcularValorHora,
} from './nomina.js';

test('salario fijo mensual se paga completo', () => {
  assert.equal(
    calcularSalarioPeriodo({
      tipoPago: 'SALARIO_FIJO',
      frecuenciaPago: 'MENSUAL',
      monto: 3000,
    }),
    3000
  );
});

test('salario fijo quincenal es la mitad del mensual', () => {
  assert.equal(
    calcularSalarioPeriodo({
      tipoPago: 'SALARIO_FIJO',
      frecuenciaPago: 'QUINCENAL',
      monto: 3000,
    }),
    1500
  );
});

test('salario fijo semanal usa sueldo mensual por 12 entre 52', () => {
  assert.equal(
    calcularSalarioPeriodo({
      tipoPago: 'SALARIO_FIJO',
      frecuenciaPago: 'SEMANAL',
      monto: 3000,
    }),
    692.31
  );
});

test('pago por horas usa la tarifa por horas ordinarias', () => {
  assert.equal(
    calcularSalarioPeriodo({
      tipoPago: 'POR_HORA',
      monto: 12.5,
      horasOrdinarias: 7.5,
    }),
    93.75
  );
});

test('valor de hora normal y horas extras usan recargo de 1.5', () => {
  const datos = {
    tipoPago: 'SALARIO_FIJO',
    frecuenciaPago: 'MENSUAL',
    monto: 3800,
    horasExtras: 2,
  };

  assert.equal(calcularValorHora(datos), 15.83);

  const horas = calcularHoras(datos);
  assert.equal(horas.ordinarias, 3800);
  assert.equal(horas.extras, 47.5);
  assert.equal(horas.total, 3847.5);
});

test('horas extras de pago por horas salen en línea aparte', () => {
  const horas = calcularHoras({
    tipoPago: 'POR_HORA',
    monto: 10,
    horasOrdinarias: 8,
    horasExtras: 2,
  });

  assert.equal(horas.ordinarias, 80);
  assert.equal(horas.extras, 30);
  assert.equal(horas.total, 110);
});

test('aportes de ley aplican topes y separan empleado de patrono', () => {
  const aportes = calcularAportesLey({
    base: 1000,
    parametros: [
      {
        codigo: 'IVSS',
        porcentaje_empleado: '4.0000',
        porcentaje_patronal: '9.0000',
        tope_salario_base: '800',
      },
      {
        codigo: 'RPE',
        porcentajeEmpleado: 0.5,
        porcentajePatronal: 2,
        activo: true,
      },
      {
        codigo: 'INCES',
        porcentajeEmpleado: 0,
        porcentajePatronal: 2,
        activo: false,
      },
    ],
  });

  assert.equal(aportes.totalEmpleado, 37);
  assert.equal(aportes.totalPatronal, 92);
  assert.deepEqual(aportes.detalles[0], {
    codigo: 'IVSS',
    baseAplicable: 800,
    porcentajeEmpleado: 4,
    porcentajePatronal: 9,
    montoEmpleado: 32,
    montoPatronal: 72,
    topeSalarioBase: 800,
  });
});

test('neto excluye aportes patronales aunque tengan naturaleza débito', () => {
  const resumen = calcularNetoPagar([
    { tipoConcepto: 'ASIGNACION', monto: 1000 },
    { tipo_concepto: 'DEDUCCION', monto: 100 },
    {
      tipoConcepto: 'APORTE_PATRONAL',
      naturaleza: 'DEBITO',
      monto: 150,
    },
  ]);

  assert.deepEqual(resumen, {
    asignaciones: 1000,
    deducciones: 100,
    aportesPatronales: 150,
    neto: 900,
  });
});

test('neto usa naturaleza como respaldo cuando no viene tipo_concepto', () => {
  const resumen = calcularNetoPagar([
    { naturaleza: 'CREDITO', monto: 500 },
    { naturaleza: 'DEBITO', monto: 75 },
  ]);

  assert.equal(resumen.neto, 425);
  assert.equal(resumen.aportesPatronales, 0);
});

test('funciones rechazan datos inválidos', () => {
  assert.throws(
    () => calcularSalarioPeriodo({ tipoPago: 'HORA', monto: 10 }),
    /tipoPago debe ser SALARIO_FIJO o POR_HORA\./
  );
  assert.throws(
    () =>
      calcularSalarioPeriodo({
        tipoPago: 'SALARIO_FIJO',
        frecuenciaPago: 'DIARIA',
        monto: 10,
      }),
    /frecuenciaPago debe ser MENSUAL, QUINCENAL o SEMANAL\./
  );
});
