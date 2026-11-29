import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config({
  path: resolve(dirname(fileURLToPath(import.meta.url)), '../.env'),
});

const { closePool, withTransaction } = await import('../src/config/db.js');

const EMPRESA_RIF = 'J-40123456-7';
const MARCA_NOVEDAD = 'DEMO_A4_NOVEDAD';
const MARCA_HORA = 'DEMO_A4_HORA';
const MARCA_PRESTAMO = 'DEMO_A4_PRESTAMO';

const EMPLEADOS = [
  { cedula: 'V-30100001', nombre: 'María', apellido: 'González', salario: 3800 },
  { cedula: 'V-30100002', nombre: 'Carlos', apellido: 'Ramírez', salario: 4200 },
  { cedula: 'V-30100003', nombre: 'Luisa', apellido: 'Pérez', salario: 3500 },
  { cedula: 'V-30100004', nombre: 'Andrés', apellido: 'López', salario: 4000 },
  { cedula: 'V-30100005', nombre: 'Sofía', apellido: 'Martínez', salario: 3600 },
];

async function conceptoId(client, empresaId, datos) {
  const existente = await client.query(
    'SELECT id FROM concepto WHERE empresa_id = $1 AND codigo = $2',
    [empresaId, datos.codigo]
  );
  if (existente.rowCount > 0) return existente.rows[0].id;

  const creado = await client.query(
    `INSERT INTO concepto (
       empresa_id, codigo, nombre, tipo_concepto, categoria,
       naturaleza, unidad, es_fijo, es_imponible, activo
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE)
     RETURNING id`,
    [
      empresaId,
      datos.codigo,
      datos.nombre,
      datos.tipo_concepto,
      datos.categoria,
      datos.naturaleza,
      datos.unidad,
      datos.es_fijo,
      datos.es_imponible,
    ]
  );
  return creado.rows[0].id;
}

async function cargoId(client, empresaId) {
  const nombre = 'Analista de Nómina Demo';
  const existente = await client.query(
    'SELECT id FROM cargo WHERE empresa_id = $1 AND nombre = $2',
    [empresaId, nombre]
  );
  if (existente.rowCount > 0) return existente.rows[0].id;

  const creado = await client.query(
    'INSERT INTO cargo (empresa_id, nombre, descripcion, activo) VALUES ($1, $2, $3, TRUE) RETURNING id',
    [empresaId, nombre, 'Cargo creado para los datos de demostración.']
  );
  return creado.rows[0].id;
}

async function usuarioId(client, empresaId) {
  const res = await client.query(
    "SELECT id FROM usuario WHERE empresa_id = $1 AND username = 'admin'",
    [empresaId]
  );
  if (res.rowCount === 0) throw new Error('Ejecuta primero node scripts/seed.js.');
  return res.rows[0].id;
}

async function periodoId(client, empresaId) {
  const fechaInicio = '2026-12-01';
  const fechaFin = '2026-12-15';
  const existente = await client.query(
    'SELECT id FROM periodo_nomina WHERE empresa_id = $1 AND fecha_inicio = $2 AND fecha_fin = $3',
    [empresaId, fechaInicio, fechaFin]
  );
  if (existente.rowCount > 0) return existente.rows[0].id;

  const creado = await client.query(
    `INSERT INTO periodo_nomina (
       empresa_id, frecuencia, fecha_inicio, fecha_fin, fecha_pago, estado
     )
     VALUES ($1, 'QUINCENAL', $2, $3, '2026-12-20', 'BORRADOR')
     RETURNING id`,
    [empresaId, fechaInicio, fechaFin]
  );
  return creado.rows[0].id;
}

async function contratosDemo(client, empresaId, cargo) {
  const contratos = [];

  for (const empleado of EMPLEADOS) {
    let personaRes = await client.query(
      'SELECT id FROM persona WHERE empresa_id = $1 AND cedula = $2',
      [empresaId, empleado.cedula]
    );
    let personaId;
    if (personaRes.rowCount > 0) {
      personaId = personaRes.rows[0].id;
    } else {
      const creada = await client.query(
        `INSERT INTO persona (
           empresa_id, cedula, primer_nombre, primer_apellido, estado
         )
         VALUES ($1, $2, $3, $4, 'ACTIVO')
         RETURNING id`,
        [empresaId, empleado.cedula, empleado.nombre, empleado.apellido]
      );
      personaId = creada.rows[0].id;
    }

    let contratoRes = await client.query(
      `SELECT id FROM contrato
       WHERE empresa_id = $1 AND persona_id = $2 AND cargo_id = $3
       LIMIT 1`,
      [empresaId, personaId, cargo]
    );
    let contratoId;
    if (contratoRes.rowCount > 0) {
      contratoId = contratoRes.rows[0].id;
    } else {
      const creado = await client.query(
        `INSERT INTO contrato (
           empresa_id, persona_id, cargo_id, fecha_inicio,
           tipo_pago, frecuencia_pago, horas_semanales, estado
         )
         VALUES ($1, $2, $3, '2024-01-15', 'SALARIO_FIJO', 'QUINCENAL', 40, 'VIGENTE')
         RETURNING id`,
        [empresaId, personaId, cargo]
      );
      contratoId = creado.rows[0].id;
    }

    const salarioRes = await client.query(
      'SELECT id FROM contrato_salario WHERE contrato_id = $1 AND vigente_desde = $2',
      [contratoId, '2024-01-15']
    );
    if (salarioRes.rowCount === 0) {
      await client.query(
        `INSERT INTO contrato_salario (
           contrato_id, monto, vigente_desde, motivo
         )
         VALUES ($1, $2, '2024-01-15', 'Salario inicial de demostración.')`,
        [contratoId, empleado.salario]
      );
    }

    contratos.push(contratoId);
  }

  return contratos;
}

async function afiliacionesDemo(client, contratos) {
  const tipos = await client.query(
    "SELECT id FROM tipo_aporte_ley WHERE codigo IN ('IVSS', 'INCES') ORDER BY id"
  );

  for (const contratoId of contratos) {
    for (const tipo of tipos.rows) {
      const existente = await client.query(
        'SELECT id FROM afiliacion_ley WHERE contrato_id = $1 AND tipo_aporte_id = $2',
        [contratoId, tipo.id]
      );
      if (existente.rowCount > 0) continue;

      await client.query(
        `INSERT INTO afiliacion_ley (
           contrato_id, tipo_aporte_id, nro_afiliacion, fecha_afiliacion, estado
         )
         VALUES ($1, $2, $3, '2024-01-15', 'ACTIVO')`,
        [contratoId, tipo.id, `DEMO-${String(tipo.id).padStart(3, '0')}-${String(contratoId).slice(0, 8)}`]
      );
    }
  }
}

async function novedadesDemo(client, empresaId, contratos, conceptos, periodo, usuario) {
  await client.query(
    'DELETE FROM novedad WHERE empresa_id = $1 AND observacion = $2',
    [empresaId, MARCA_NOVEDAD]
  );

  const filas = [
    { contrato: 0, concepto: conceptos.bono, cantidad: 2, monto: 150, estado: 'PENDIENTE', dia: '03' },
    { contrato: 1, concepto: conceptos.ivss, cantidad: 1, monto: 42, estado: 'APROBADA', dia: '04' },
    { contrato: 2, concepto: conceptos.bono, cantidad: 1, monto: 150, estado: 'RECHAZADA', dia: '05' },
    { contrato: 3, concepto: conceptos.bono, cantidad: 3, monto: 150, estado: 'PENDIENTE', dia: '08' },
    { contrato: 4, concepto: conceptos.ivss, cantidad: 1, monto: 36, estado: 'PENDIENTE', dia: '10' },
  ];

  for (const fila of filas) {
    await client.query(
      `INSERT INTO novedad (
         empresa_id, contrato_id, concepto_id, periodo_id, cantidad,
         monto_unitario, monto_total, fecha_novedad, observacion,
         estado, registrado_por, aprobado_por
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        empresaId,
        contratos[fila.contrato],
        fila.concepto,
        periodo,
        fila.cantidad,
        fila.monto,
        fila.cantidad * fila.monto,
        `2026-12-${fila.dia}`,
        MARCA_NOVEDAD,
        fila.estado,
        usuario,
        fila.estado === 'PENDIENTE' ? null : usuario,
      ]
    );
  }
}

async function horasDemo(client, empresaId, contratos, periodo, usuario) {
  await client.query(
    'DELETE FROM registro_horas WHERE empresa_id = $1 AND descripcion = $2',
    [empresaId, MARCA_HORA]
  );

  for (let indice = 0; indice < contratos.length; indice += 1) {
    await client.query(
      `INSERT INTO registro_horas (
         empresa_id, contrato_id, periodo_id, fecha, tipo_hora, horas,
         factor_recargo, descripcion, estado, registrado_por, aprobado_por
       )
       VALUES ($1, $2, $3, '2026-12-02', 'ORDINARIA', 8, 1, $4, 'APROBADO', $5, $5)`,
      [empresaId, contratos[indice], periodo, MARCA_HORA, usuario]
    );

    await client.query(
      `INSERT INTO registro_horas (
         empresa_id, contrato_id, periodo_id, fecha, tipo_hora, horas,
         factor_recargo, descripcion, estado, registrado_por
       )
       VALUES ($1, $2, $3, '2026-12-06', 'EXTRA', 2, 1.5, $4, 'PENDIENTE', $5)`,
      [empresaId, contratos[indice], periodo, MARCA_HORA, usuario]
    );
  }
}

async function prestamoDemo(client, empresaId, contratos, conceptos) {
  await client.query(
    `DELETE FROM cuota_prestamo
     WHERE prestamo_id IN (
       SELECT id FROM prestamo WHERE empresa_id = $1 AND observacion = $2
     )`,
    [empresaId, MARCA_PRESTAMO]
  );
  await client.query(
    'DELETE FROM prestamo WHERE empresa_id = $1 AND observacion = $2',
    [empresaId, MARCA_PRESTAMO]
  );

  const creado = await client.query(
    `INSERT INTO prestamo (
       empresa_id, contrato_id, concepto_id, monto_aprobado, saldo_pendiente,
       nro_cuotas, modalidad_descuento, valor_cuota,
       fecha_aprobacion, fecha_inicio_descuento, estado, observacion
     )
     VALUES ($1, $2, $3, 10000, 6666.67, 3, 'CUOTA_FIJA', 3333.33,
             '2026-11-15', '2026-12-01', 'ACTIVO', $4)
     RETURNING id`,
    [empresaId, contratos[0], conceptos.prestamo, MARCA_PRESTAMO]
  );
  const prestamoId = creado.rows[0].id;

  const cuotas = [
    { nro: 1, vencimiento: '2026-12-01', monto: 3333.33, estado: 'PENDIENTE' },
    { nro: 2, vencimiento: '2027-01-01', monto: 3333.33, estado: 'CONDONADA' },
    { nro: 3, vencimiento: '2027-02-01', monto: 3333.34, estado: 'PENDIENTE' },
  ];

  for (const cuota of cuotas) {
    await client.query(
      `INSERT INTO cuota_prestamo (
         prestamo_id, nro_cuota, periodo_id, fecha_vencimiento,
         monto_cuota, monto_descontado, estado
       )
       VALUES ($1, $2, NULL, $3, $4, 0, $5)`,
      [prestamoId, cuota.nro, cuota.vencimiento, cuota.monto, cuota.estado]
    );
  }
}

async function seedDemo() {
  try {
    const resumen = await withTransaction(async (client) => {
      const empresaRes = await client.query(
        'SELECT id FROM empresa WHERE rif = $1',
        [EMPRESA_RIF]
      );
      if (empresaRes.rowCount === 0) throw new Error('Ejecuta primero node scripts/seed.js.');
      const empresaId = empresaRes.rows[0].id;

      const conceptos = {
        bono: await conceptoId(client, empresaId, {
          codigo: 'BONO_ALIM',
          nombre: 'Bono de Alimentación',
          tipo_concepto: 'ASIGNACION',
          categoria: 'BONO',
          naturaleza: 'CREDITO',
          unidad: 'MONTO',
          es_fijo: true,
          es_imponible: false,
        }),
        ivss: await conceptoId(client, empresaId, {
          codigo: 'DED_IVSS',
          nombre: 'Deducción IVSS Empleado',
          tipo_concepto: 'DEDUCCION',
          categoria: 'LEY',
          naturaleza: 'DEBITO',
          unidad: 'MONTO',
          es_fijo: false,
          es_imponible: false,
        }),
        prestamo: await conceptoId(client, empresaId, {
          codigo: 'DED_PREST',
          nombre: 'Deducción Préstamos',
          tipo_concepto: 'DEDUCCION',
          categoria: 'PRESTAMO',
          naturaleza: 'DEBITO',
          unidad: 'MONTO',
          es_fijo: false,
          es_imponible: false,
        }),
      };

      const cargo = await cargoId(client, empresaId);
      const contratos = await contratosDemo(client, empresaId, cargo);
      const periodo = await periodoId(client, empresaId);
      const usuario = await usuarioId(client, empresaId);

      await afiliacionesDemo(client, contratos);
      await novedadesDemo(client, empresaId, contratos, conceptos, periodo, usuario);
      await horasDemo(client, empresaId, contratos, periodo, usuario);
      await prestamoDemo(client, empresaId, contratos, conceptos);

      const conteos = await client.query(
        `SELECT
           (SELECT count(*)::int FROM contrato WHERE empresa_id = $1) AS contratos,
           (SELECT count(*)::int FROM novedad WHERE empresa_id = $1) AS novedades,
           (SELECT count(*)::int FROM registro_horas WHERE empresa_id = $1) AS horas,
           (SELECT count(*)::int FROM prestamo WHERE empresa_id = $1) AS prestamos,
           (SELECT count(*)::int FROM cuota_prestamo) AS cuotas,
           (SELECT count(*)::int FROM afiliacion_ley) AS afiliaciones`,
        [empresaId]
      );
      return { empresaId, ...conteos.rows[0] };
    });

    console.log('Seed demo completado con éxito.');
    console.log(resumen);
  } finally {
    await closePool();
  }
}

seedDemo().catch((err) => {
  console.error('Error en seed demo:', err.message);
  process.exitCode = 1;
});
