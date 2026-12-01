import assert from 'node:assert/strict';
import test from 'node:test';
import {
  contarContratosPorVencer,
  obtenerAccesosRapidos,
  periodoActualDashboard,
  proximaCuotaDashboard,
  reciboMasReciente,
  rolPrincipal,
} from './dashboardPage.model.js';

test('elige el período que incluye la fecha actual antes de usar estados pendientes', () => {
  const periodos = [
    { id: 'anterior', estado: 'PAGADO', fecha_inicio: '2026-01-01', fecha_fin: '2026-01-15' },
    { id: 'actual', estado: 'PRENOMINA', fecha_inicio: '2026-02-01', fecha_fin: '2026-02-15' },
    { id: 'siguiente', estado: 'BORRADOR', fecha_inicio: '2026-03-01', fecha_fin: '2026-03-15' },
  ];

  assert.equal(periodoActualDashboard(periodos, new Date('2026-02-10T12:00:00')).id, 'actual');
});

test('cuenta solo contratos vigentes que vencen dentro del período de 30 días', () => {
  const contratos = [
    { estado: 'VIGENTE', fecha_fin: '2026-02-10' },
    { estado: 'VIGENTE', fecha_fin: '2026-03-12' },
    { estado: 'VIGENTE', fecha_fin: '2026-03-13' },
    { estado: 'FINALIZADO', fecha_fin: '2026-02-20' },
  ];

  assert.equal(contarContratosPorVencer(contratos, new Date('2026-02-10T12:00:00')), 2);
});

test('selecciona el recibo más reciente sin modificar la lista original', () => {
  const recibos = [
    { id: 'viejo', fecha_pago: '2026-01-01' },
    { id: 'nuevo', fecha_pago: '2026-02-01' },
  ];

  assert.equal(reciboMasReciente(recibos).id, 'nuevo');
  assert.equal(recibos[0].id, 'viejo');
});

test('selecciona la cuota pendiente con vencimiento más próximo', () => {
  const cuotas = [
    { id: 'pagada', estado: 'PAGADO', fecha_vencimiento: '2026-02-01' },
    { id: 'posterior', estado: 'PENDIENTE', fecha_vencimiento: '2026-03-01' },
    { id: 'proxima', estado: 'PENDIENTE', fecha_vencimiento: '2026-02-15' },
  ];

  assert.equal(proximaCuotaDashboard(cuotas).id, 'proxima');
});

test('prioriza el perfil de mayor alcance cuando hay varios asignados', () => {
  assert.equal(
    rolPrincipal({ perfiles: [{ nombre_perfil: 'USUARIO' }, { nombre_perfil: 'RRHH' }] }),
    'RRHH'
  );
});

test('limita accesos rápidos del trabajador a autoservicio y perfil', () => {
  const accesos = obtenerAccesosRapidos({
    opciones: [
      { nombre: 'MIS_DATOS' },
      { nombre: 'MIS_RECIBOS' },
    ],
  });
  const rutas = accesos.map((acceso) => acceso.ruta);

  assert.ok(rutas.includes('/mis/recibos'));
  assert.ok(rutas.includes('/mis/contrato'));
  assert.ok(rutas.includes('/mis/prestamos'));
  assert.ok(rutas.includes('/mi-perfil'));
  assert.ok(!rutas.some((ruta) => ruta.startsWith('/seguridad')));
});
