import { METODOS_ACCION } from '../config/permisos.config.js';

export const DEMO_LOCAL_CREDENTIALS = Object.freeze({
  username: 'demo',
  password: 'NominaDemo2026',
  rif: 'J-40123456-7',
});

const STORAGE_KEY = 'sistema_nomina_demo_local_v1';
const STORAGE_VERSION = 2;
const OPCIONES_DEMO = [
  'CATALOGOS',
  'RRHH',
  'SOLICITUDES_CUENTA',
  'CONCEPTOS',
  'NOMINA',
  'PRESTAMOS',
  'SEGURIDAD',
  'MIS_DATOS',
  'MIS_RECIBOS',
];
const METODOS_DEMO = Object.values(METODOS_ACCION)
  .flatMap((acciones) => Object.values(acciones))
  .filter((permiso, index, permisos) =>
    permisos.findIndex((actual) => actual.join('|') === permiso.join('|')) === index
  )
  .map(([subsistema, clase, metodo], index) => ({
    id: `metodo-demo-${index + 1}`,
    nombre: metodo,
    subsistema,
    clase,
    metodo,
  }));

function crearId(prefijo) {
  const valor = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
  return `${prefijo}-${valor}`;
}

function fechaIso(fecha) {
  return fecha.toISOString().slice(0, 10);
}

function crearEstadoInicial() {
  const hoy = new Date();
  const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  const finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
  const empresaId = 'empresa-demo';
  const personas = [
    {
      id: 'persona-demo-1',
      empresa_id: empresaId,
      cedula: 'V-00000001',
      primer_nombre: 'Ana',
      segundo_nombre: 'Demo',
      primer_apellido: 'Demostración',
      segundo_apellido: '',
      nombres: 'Ana',
      apellidos: 'Demostración',
      nombre_completo: 'Ana Demostración',
      nombreCompleto: 'Ana Demostración',
      email: 'ana@example.invalid',
      nro_tlf: '0000-0000000',
      telefono: '0000-0000000',
      sexo: 'F',
      estado_civil: 'SOLTERO',
      estado: 'ACTIVO',
      activo: true,
    },
    {
      id: 'persona-demo-2',
      empresa_id: empresaId,
      cedula: 'V-00000002',
      primer_nombre: 'Luis',
      segundo_nombre: 'Demo',
      primer_apellido: 'Ejemplo',
      segundo_apellido: '',
      nombres: 'Luis',
      apellidos: 'Ejemplo',
      nombre_completo: 'Luis Ejemplo',
      nombreCompleto: 'Luis Ejemplo',
      email: 'luis@example.invalid',
      nro_tlf: '0000-0000000',
      telefono: '0000-0000000',
      sexo: 'M',
      estado_civil: 'SOLTERO',
      estado: 'ACTIVO',
      activo: true,
    },
  ];
  const cargos = [
    { id: 'cargo-demo-1', nombre: 'Analista de RR. HH.', activo: true },
    { id: 'cargo-demo-2', nombre: 'Asistente administrativo', activo: true },
  ];
  const contratos = [
    {
      id: 'contrato-demo-1',
      empresa_id: empresaId,
      persona_id: personas[0].id,
      cargo_id: cargos[0].id,
      estado: 'VIGENTE',
      fecha_inicio: fechaIso(inicioMes),
      fecha_fin: null,
      salario_base: 1250,
      sueldo: 1250,
      moneda_codigo: 'VES',
    },
    {
      id: 'contrato-demo-2',
      empresa_id: empresaId,
      persona_id: personas[1].id,
      cargo_id: cargos[1].id,
      estado: 'VIGENTE',
      fecha_inicio: fechaIso(inicioMes),
      fecha_fin: null,
      salario_base: 980,
      sueldo: 980,
      moneda_codigo: 'VES',
    },
  ];
  const periodoId = 'periodo-demo-1';
  const periodo = {
    id: periodoId,
    empresa_id: empresaId,
    nombre: 'Período de demostración',
    anio: hoy.getFullYear(),
    mes: hoy.getMonth() + 1,
    fecha_inicio: fechaIso(inicioMes),
    fecha_fin: fechaIso(finMes),
    estado: 'ABIERTO',
    recibos_pendientes: 2,
  };
  const prestamoId = 'prestamo-demo-1';

  return {
    version: STORAGE_VERSION,
    accounts: [],
    adminPasswordHash: null,
    personas,
    cargos,
    contratos,
    periodos: [periodo],
    recibos: contratos.map((contrato, indice) => ({
      id: `recibo-demo-${indice + 1}`,
      empresa_id: empresaId,
      periodo_id: periodoId,
      contrato_id: contrato.id,
      persona_id: contrato.persona_id,
      estado: 'PENDIENTE',
      salario_base: contrato.salario_base,
      total_asignaciones: 0,
      total_deducciones: 0,
      neto_pagar: contrato.salario_base,
      fecha_pago: null,
    })),
    prestamos: [
      {
        id: prestamoId,
        empresa_id: empresaId,
        persona_id: personas[0].id,
        numero: 'DEMO-001',
        monto_original: 300,
        saldo_pendiente: 200,
        estado: 'ACTIVO',
      },
    ],
    cuotasPrestamo: [
      {
        id: 'cuota-demo-1',
        prestamo_id: prestamoId,
        numero: 1,
        monto_cuota: 100,
        estado: 'PENDIENTE',
        fecha_vencimiento: fechaIso(finMes),
      },
    ],
    paises: [{ id: 'VE', codigo: 'VE', nombre: 'Venezuela', activo: true }],
    bancos: [
      { id: 'banco-demo-1', codigo: '0102', nombre: 'Banco de Venezuela', activo: true },
      { id: 'banco-demo-2', codigo: '0134', nombre: 'Banesco', activo: true },
    ],
    empresas: [
      {
        id: empresaId,
        rif: DEMO_LOCAL_CREDENTIALS.rif,
        razon_social: 'Empresa de demostración',
        razonSocial: 'Empresa de demostración',
        nombre_comercial: 'Nómina Demo',
        nombreComercial: 'Nómina Demo',
        moneda_codigo: 'VES',
        monedaCodigo: 'VES',
        activo: true,
      },
    ],
    cuentasBancarias: [],
    conceptos: [
      { id: 'concepto-demo-1', codigo: 'ASIG-001', nombre: 'Asignación demo', tipo: 'ASIGNACION', activo: true },
      { id: 'concepto-demo-2', codigo: 'DED-001', nombre: 'Deducción demo', tipo: 'DEDUCCION', activo: true },
    ],
    asignaciones: [],
    novedades: [
      {
        id: 'novedad-demo-1',
        empresa_id: empresaId,
        persona_id: personas[0].id,
        tipo: 'Permiso',
        descripcion: 'Novedad de ejemplo pendiente de revisión',
        fecha_inicio: fechaIso(inicioMes),
        estado: 'PENDIENTE',
      },
    ],
    horas: [
      {
        id: 'horas-demo-1',
        empresa_id: empresaId,
        persona_id: personas[1].id,
        fecha: fechaIso(inicioMes),
        cantidad_horas: 1,
        estado: 'PENDIENTE',
        descripcion: 'Registro de horas demo',
      },
    ],
    solicitudesCuenta: [],
    tiposAporte: [
      { id: 'aporte-demo-1', codigo: 'SSO', nombre: 'Seguro Social Obligatorio', activo: true },
      { id: 'aporte-demo-2', codigo: 'FAOV', nombre: 'Fondo de Ahorro Obligatorio para la Vivienda', activo: true },
    ],
    parametrosAporte: [],
    afiliaciones: [],
    usuarios: [
      {
        id: 'usuario-demo-admin',
        username: DEMO_LOCAL_CREDENTIALS.username,
        nombre_completo: 'Administrador Demo',
        email: 'demo@example.invalid',
        activo: true,
        bloqueado: false,
        perfiles: [{ id: 'perfil-demo-admin', nombre_perfil: 'ADMIN' }],
      },
    ],
    perfiles: [{ id: 'perfil-demo-admin', nombre: 'Administrador Demo', nombre_perfil: 'ADMIN', activo: true }],
    opciones: OPCIONES_DEMO.map((nombre, index) => ({
      id: `opcion-demo-${index + 1}`,
      nombre,
      descripcion: `Acceso de demostración: ${nombre}`,
      orden: index + 1,
      subsistema: 'Demostración',
    })),
    metodos: METODOS_DEMO,
    permisos: {
      'perfil-demo-admin': {
        opcion_ids: OPCIONES_DEMO.map((_, index) => `opcion-demo-${index + 1}`),
        metodo_ids: METODOS_DEMO.map((metodo) => metodo.id),
      },
    },
    prenominas: {},
    salarios: {},
  };
}

function guardarEstado(estado) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(estado));
}

function migrarEstadoV1(estado) {
  const inicial = crearEstadoInicial();
  return {
    ...inicial,
    ...estado,
    version: STORAGE_VERSION,
    personas: (estado.personas || inicial.personas).map((persona) => ({
      ...persona,
      primer_nombre: persona.primer_nombre || persona.nombres || '',
      primer_apellido: persona.primer_apellido || persona.apellidos || '',
      nro_tlf: persona.nro_tlf || persona.telefono || '',
    })),
    solicitudesCuenta: estado.solicitudesCuenta || [],
    metodos: METODOS_DEMO,
    permisos: { ...inicial.permisos, ...(estado.permisos || {}) },
  };
}

function leerEstado() {
  const contenido = localStorage.getItem(STORAGE_KEY);
  if (!contenido) {
    const inicial = crearEstadoInicial();
    guardarEstado(inicial);
    return inicial;
  }

  let estado = JSON.parse(contenido);
  if (estado?.version === 1) {
    estado = migrarEstadoV1(estado);
    guardarEstado(estado);
  }
  if (estado?.version !== STORAGE_VERSION) {
    throw new Error('Los datos demo locales no tienen un formato compatible. Borra el almacenamiento local de esta app para reiniciarlos.');
  }
  return estado;
}

async function hashContraseña(password, salt) {
  if (!globalThis.crypto?.subtle || !globalThis.TextEncoder) {
    throw new Error('Este navegador no permite proteger las credenciales demo localmente. Usa localhost con un navegador actualizado.');
  }

  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  const hash = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function nuevoSalt() {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function coincideContraseña(password, registro) {
  if (!registro?.salt || !registro?.hash) return false;
  return (await hashContraseña(password, registro.salt)) === registro.hash;
}

function crearSesion(usuario) {
  return {
    token: 'demo-local',
    modoDemoLocal: true,
    usuario: {
      id: usuario.id,
      username: usuario.username,
      nombreCompleto: usuario.nombre_completo || usuario.nombreCompleto || usuario.username,
      email: usuario.email || '',
      debeCambiarClave: false,
    },
    empresa: {
      id: 'empresa-demo',
      rif: DEMO_LOCAL_CREDENTIALS.rif,
      razonSocial: 'Empresa de demostración',
      nombreComercial: 'Nómina Demo',
      monedaCodigo: 'VES',
    },
    perfiles: [{ id: 'perfil-demo-admin', nombre_perfil: 'ADMIN', nombre: 'Administrador Demo' }],
    opciones: OPCIONES_DEMO.map((nombre, index) => ({
      id: `opcion-demo-${index + 1}`,
      nombre,
      descripcion: `Acceso de demostración: ${nombre}`,
      orden: index + 1,
      subsistema: 'Demostración',
    })),
    metodos: METODOS_DEMO,
  };
}

export function normalizarSesionDemoLocal(sesion) {
  if (!sesion?.modoDemoLocal) return sesion;
  return {
    ...sesion,
    perfiles: [{ id: 'perfil-demo-admin', nombre_perfil: 'ADMIN', nombre: 'Administrador Demo' }],
    opciones: OPCIONES_DEMO.map((nombre, index) => ({
      id: `opcion-demo-${index + 1}`,
      nombre,
      descripcion: `Acceso de demostración: ${nombre}`,
      orden: index + 1,
      subsistema: 'Demostración',
    })),
    metodos: METODOS_DEMO,
  };
}

export async function autenticarDemoLocal({ username = '', password = '', empresa = '' }) {
  try {
    const rif = String(empresa).trim().toUpperCase() || DEMO_LOCAL_CREDENTIALS.rif;
    if (rif !== DEMO_LOCAL_CREDENTIALS.rif) {
      return { ok: false, status: 401, message: `Usa el RIF demo ${DEMO_LOCAL_CREDENTIALS.rif}.`, sesion: null };
    }

    const estado = leerEstado();
    const nombreUsuario = String(username).trim().toLowerCase();
    const admin = estado.usuarios.find((usuario) => usuario.username.toLowerCase() === DEMO_LOCAL_CREDENTIALS.username);
    const cuenta = estado.accounts.find((usuario) => usuario.username.toLowerCase() === nombreUsuario);
    let autenticado = false;
    let usuario = null;

    if (nombreUsuario === DEMO_LOCAL_CREDENTIALS.username) {
      autenticado = estado.adminPasswordHash
        ? await coincideContraseña(password, estado.adminPasswordHash)
        : password === DEMO_LOCAL_CREDENTIALS.password;
      usuario = admin;
    } else if (cuenta) {
      autenticado = await coincideContraseña(password, cuenta.password);
      usuario = cuenta;
    }

    if (!autenticado || !usuario) {
      return { ok: false, status: 401, message: 'Usuario o contraseña demo incorrectos.', sesion: null };
    }

    return {
      ok: true,
      status: 200,
      message: 'Sesión demo local iniciada. Los cambios se guardan solo en este navegador.',
      sesion: crearSesion(usuario),
    };
  } catch (error) {
    return {
      ok: false,
      status: 500,
      message: error?.message || 'No se pudo iniciar la sesión demo local.',
      sesion: null,
    };
  }
}

export async function solicitarCuentaDemoLocal(datos = {}) {
  try {
    const username = String(datos.username || '').trim();
    const email = String(datos.email || '').trim().toLowerCase();
    const cedula = String(datos.cedula || '').trim();
    const password = String(datos.password || '');

    if (!username || !email || !cedula || !password) {
      return { ok: false, message: 'Completa todos los campos para crear la cuenta demo.' };
    }
    if (password.length < 8 || !/[A-Z]/.test(password) || !/\d/.test(password)) {
      return { ok: false, message: 'La contraseña debe tener 8 caracteres, una mayúscula y un número.' };
    }

    const estado = leerEstado();
    const nombresReservados = [
      DEMO_LOCAL_CREDENTIALS.username,
      ...estado.accounts.map((cuenta) => cuenta.username.toLowerCase()),
    ];
    if (nombresReservados.includes(username.toLowerCase())) {
      return { ok: false, message: 'Ese nombre de usuario ya está registrado en este navegador.' };
    }
    if (
      estado.accounts.some((cuenta) => cuenta.email.toLowerCase() === email || cuenta.cedula === cedula) ||
      estado.solicitudesCuenta.some((cuenta) => (
        cuenta.username.toLowerCase() === username.toLowerCase() ||
        cuenta.email.toLowerCase() === email ||
        cuenta.cedula === cedula
      ))
    ) {
      return { ok: false, message: 'El correo o la cédula ya están registrados en este navegador.' };
    }

    const salt = nuevoSalt();
    const solicitud = {
      id: crearId('usuario'),
      username,
      email,
      cedula,
      primer_nombre: username,
      primer_apellido: '',
      creado_en: new Date().toISOString(),
      estado: 'PENDIENTE',
      password: { salt, hash: await hashContraseña(password, salt) },
    };
    estado.solicitudesCuenta.push(solicitud);
    guardarEstado(estado);
    return {
      ok: true,
      message: 'Solicitud demo guardada localmente. Entra como demo y apruébala en RR. HH. > Solicitudes de cuenta; no se envió ningún correo.',
    };
  } catch (error) {
    return {
      ok: false,
      message: error?.message || 'No se pudo crear la cuenta demo local.',
    };
  }
}

function responder(data, message = 'Operación demo completada.') {
  return { ok: true, status: 200, message, data };
}

function fallar(message, status = 400, code = 'DEMO_LOCAL_ERROR') {
  return { ok: false, status, code, message, data: null };
}

function leerBody(opciones) {
  if (!opciones.body) return {};
  if (typeof opciones.body === 'object') return opciones.body;
  try {
    return JSON.parse(opciones.body);
  } catch (error) {
    throw new Error(`El cuerpo de la solicitud demo no es JSON válido: ${error.message}`);
  }
}

function obtenerColeccion(pathname) {
  const rutas = {
    '/rrhh/personas': 'personas',
    '/rrhh/cargos': 'cargos',
    '/rrhh/contratos': 'contratos',
    '/nomina/periodos': 'periodos',
    '/nomina/recibos': 'recibos',
    '/mis/recibos': 'recibos',
    '/catalogos/paises': 'paises',
    '/catalogos/bancos': 'bancos',
    '/catalogos/empresas': 'empresas',
    '/catalogos/cuentas-bancarias': 'cuentasBancarias',
    '/conceptos/conceptos': 'conceptos',
    '/conceptos/asignaciones': 'asignaciones',
    '/conceptos/novedades': 'novedades',
    '/conceptos/horas': 'horas',
    '/conceptos/aportes/tipos': 'tiposAporte',
    '/conceptos/aportes/parametros': 'parametrosAporte',
    '/conceptos/aportes/afiliaciones': 'afiliaciones',
    '/prestamos': 'prestamos',
    '/mis/prestamos': 'prestamos',
    '/seguridad/usuarios': 'usuarios',
    '/seguridad/perfiles': 'perfiles',
    '/seguridad/solicitudes-cuenta': 'solicitudesCuenta',
    '/seguridad/opciones': 'opciones',
    '/seguridad/metodos': 'metodos',
  };

  return Object.entries(rutas)
    .sort(([a], [b]) => b.length - a.length)
    .find(([ruta]) => pathname === ruta || pathname.startsWith(`${ruta}/`)) || null;
}

function presentarRegistro(coleccion, registro, estado) {
  const resultado = { ...registro };
  if (coleccion === 'contratos') {
    resultado.persona = estado.personas.find((persona) => String(persona.id) === String(registro.persona_id)) || registro.persona || null;
    resultado.cargo = estado.cargos.find((cargo) => String(cargo.id) === String(registro.cargo_id)) || registro.cargo || null;
  }
  if (coleccion === 'recibos') {
    resultado.persona = estado.personas.find((persona) => String(persona.id) === String(registro.persona_id)) || null;
    resultado.periodo = estado.periodos.find((periodo) => String(periodo.id) === String(registro.periodo_id)) || null;
  }
  if (coleccion === 'cuentasBancarias') {
    resultado.banco = estado.bancos.find((banco) => String(banco.id) === String(registro.banco_id)) || registro.banco || null;
  }
  if (coleccion === 'asignaciones') {
    resultado.concepto = estado.conceptos.find((concepto) => String(concepto.id) === String(registro.concepto_id)) || registro.concepto || null;
    resultado.contrato = estado.contratos.find((contrato) => String(contrato.id) === String(registro.contrato_id)) || registro.contrato || null;
  }
  if (coleccion === 'prestamos') {
    resultado.persona = estado.personas.find((persona) => String(persona.id) === String(registro.persona_id)) || registro.persona || null;
  }
  return resultado;
}

function filtrarColeccion(filas, parametros) {
  return filas.filter((fila) => {
    for (const nombre of ['estado', 'periodoId', 'periodo_id', 'contrato_id', 'persona_id', 'prestamo_id', 'empresaId']) {
      const valor = parametros.get(nombre);
      if (!valor) continue;
      const clave = nombre === 'periodoId' ? 'periodo_id' : nombre === 'empresaId' ? 'empresa_id' : nombre;
      if (fila[clave] !== undefined && String(fila[clave]) !== valor) return false;
    }
    return true;
  });
}

function responderColeccion(pathname, metodo, parametros, body, estado) {
  const encontrada = obtenerColeccion(pathname);
  if (!encontrada) return null;
  const [rutaBase, nombre] = encontrada;
  const resto = pathname.slice(rutaBase.length).split('/').filter(Boolean);
  const filas = estado[nombre];

  if (resto.length === 0 && metodo === 'GET') {
    const lista = nombre === 'solicitudesCuenta'
      ? filas.filter((fila) => fila.estado === 'PENDIENTE')
      : filas;
    return responder(filtrarColeccion(lista, parametros).map((fila) => presentarRegistro(nombre, fila, estado)));
  }
  if (resto.length === 0 && metodo === 'POST') {
    const creado = { ...body, id: body.id || crearId(nombre) };
    filas.push(creado);
    return responder(presentarRegistro(nombre, creado, estado), 'Registro demo creado localmente.');
  }

  const id = decodeURIComponent(resto[0] || '');
  const indice = filas.findIndex((fila) => String(fila.id) === id);
  if (indice < 0) return fallar('No se encontró el registro demo solicitado.', 404, 'DEMO_NOT_FOUND');
  if (resto.length === 1 && metodo === 'GET') {
    return responder(presentarRegistro(nombre, filas[indice], estado));
  }
  if (resto.length === 1 && (metodo === 'PATCH' || metodo === 'PUT')) {
    filas[indice] = { ...filas[indice], ...body, id: filas[indice].id };
    return responder(presentarRegistro(nombre, filas[indice], estado), 'Cambios guardados solo en este navegador.');
  }
  if (resto.length === 1 && metodo === 'DELETE') {
    const [eliminado] = filas.splice(indice, 1);
    return responder({ id: eliminado.id, eliminado: true }, 'Registro demo eliminado localmente.');
  }
  if (resto.length === 2 && metodo === 'PATCH' && resto[1] === 'estado') {
    filas[indice] = { ...filas[indice], ...body, estado: body.estado || filas[indice].estado };
    return responder(presentarRegistro(nombre, filas[indice], estado), 'Estado demo actualizado localmente.');
  }
  if (resto.length === 2 && metodo === 'PATCH' && resto[1] === 'desactivar') {
    filas[indice] = { ...filas[indice], activo: false };
    return responder(presentarRegistro(nombre, filas[indice], estado), 'Registro demo desactivado localmente.');
  }
  if (resto.length === 2 && metodo === 'POST' && nombre === 'contratos' && resto[1] === 'salarios') {
    estado.salarios[id] = [...(estado.salarios[id] || []), { ...body, id: crearId('salario'), contrato_id: id }];
    return responder(estado.salarios[id].at(-1), 'Cambio salarial demo guardado localmente.');
  }
  return fallar(`La operación ${metodo} ${pathname} no está disponible en modo demo local.`, 405, 'DEMO_METHOD_NOT_SUPPORTED');
}

function respuestaDashboard(estado) {
  const activos = estado.personas.filter((persona) => persona.activo !== false && persona.estado !== 'INACTIVO').length;
  const pendientes = estado.recibos.filter((recibo) => recibo.estado !== 'PAGADO').length;
  const nominaTotal = estado.recibos.reduce((total, recibo) => total + Number(recibo.neto_pagar || 0), 0);
  return responder({
    generales: {
      personas_activas: activos,
      recibos_pendientes: pendientes,
      nomina_total: nominaTotal,
    },
    periodos: estado.periodos.map((periodo) => ({
      ...periodo,
      recibos_pendientes: estado.recibos.filter((recibo) =>
        String(recibo.periodo_id) === String(periodo.id) && recibo.estado !== 'PAGADO'
      ).length,
      total_nomina: estado.recibos
        .filter((recibo) => String(recibo.periodo_id) === String(periodo.id))
        .reduce((total, recibo) => total + Number(recibo.neto_pagar || 0), 0),
    })),
  });
}

function filasPrenomina(estado, periodoId) {
  return estado.contratos
    .filter((contrato) => contrato.estado === 'VIGENTE')
    .map((contrato) => {
      const persona = estado.personas.find((fila) => String(fila.id) === String(contrato.persona_id)) || null;
      const salario = Number(contrato.salario_base || contrato.sueldo || 0);
      return {
        id: `prenomina-${periodoId}-${contrato.id}`,
        contrato_id: contrato.id,
        persona,
        contrato: presentarRegistro('contratos', contrato, estado),
        salario_base: salario,
        total_asignaciones: 0,
        total_deducciones: 0,
        neto_pagar: salario,
        asignaciones: [],
        deducciones: [],
      };
    });
}

function manejarNomina(pathname, metodo, body, estado) {
  if (pathname === '/nomina/dashboard' && metodo === 'GET') return respuestaDashboard(estado);

  let match = pathname.match(/^\/nomina\/prenomina\/([^/]+)(?:\/(calcular|recalcular|aprobar))?$/);
  if (match) {
    const [, periodoId, accion] = match;
    if (metodo === 'GET' && !accion) {
      return responder(estado.prenominas[periodoId] || { ejecucion: null, filas: [] });
    }
    if ((metodo === 'POST' && ['calcular', 'recalcular'].includes(accion)) || (metodo === 'PATCH' && accion === 'aprobar')) {
      const previo = estado.prenominas[periodoId] || {};
      const ejecucion = {
        ...(previo.ejecucion || {}),
        periodo_id: periodoId,
        estado: accion === 'aprobar' ? 'APROBADA' : 'CALCULADA',
        actualizado_en: new Date().toISOString(),
      };
      estado.prenominas[periodoId] = {
        ejecucion,
        filas: accion === 'aprobar' && previo.filas ? previo.filas : filasPrenomina(estado, periodoId),
      };
      return responder(estado.prenominas[periodoId], 'Prenómina demo procesada localmente.');
    }
    if (metodo === 'DELETE' && !accion) {
      delete estado.prenominas[periodoId];
      return responder({ ejecucion: null, filas: [] }, 'Prenómina demo descartada localmente.');
    }
  }

  match = pathname.match(/^\/nomina\/periodos\/([^/]+)\/procesar$/);
  if (match && metodo === 'POST') {
    const periodoId = decodeURIComponent(match[1]);
    const periodo = estado.periodos.find((fila) => String(fila.id) === periodoId);
    if (!periodo) return fallar('No se encontró el período demo.', 404, 'DEMO_NOT_FOUND');
    const nomina = estado.prenominas[periodoId] || { filas: filasPrenomina(estado, periodoId) };
    const recibos = nomina.filas.map((fila) => ({
      id: crearId('recibo'),
      empresa_id: 'empresa-demo',
      periodo_id: periodoId,
      contrato_id: fila.contrato_id,
      persona_id: fila.persona?.id,
      estado: 'PENDIENTE',
      salario_base: fila.salario_base,
      total_asignaciones: fila.total_asignaciones,
      total_deducciones: fila.total_deducciones,
      neto_pagar: fila.neto_pagar,
      fecha_pago: null,
    }));
    estado.recibos.push(...recibos);
    periodo.estado = 'PROCESADO';
    return responder(recibos, 'Recibos demo generados localmente.');
  }

  match = pathname.match(/^\/nomina\/recibos\/([^/]+)\/pagar$/);
  if (match && metodo === 'PATCH') {
    const id = decodeURIComponent(match[1]);
    const recibo = estado.recibos.find((fila) => String(fila.id) === id);
    if (!recibo) return fallar('No se encontró el recibo demo.', 404, 'DEMO_NOT_FOUND');
    Object.assign(recibo, body, { estado: 'PAGADO', fecha_pago: body.fecha_pago || fechaIso(new Date()) });
    return responder(presentarRegistro('recibos', recibo, estado), 'Pago demo registrado solo en este navegador.');
  }
  return null;
}

function manejarSeguridad(pathname, metodo, body, estado) {
  let match = pathname.match(/^\/seguridad\/solicitudes-cuenta\/([^/]+)\/(aprobar|rechazar)$/);
  if (match && metodo === 'PATCH') {
    const id = decodeURIComponent(match[1]);
    const solicitud = estado.solicitudesCuenta.find((fila) => String(fila.id) === id);
    if (!solicitud || solicitud.estado !== 'PENDIENTE') {
      return fallar('No se encontró la solicitud demo pendiente.', 404, 'DEMO_NOT_FOUND');
    }
    solicitud.estado = match[2] === 'aprobar' ? 'APROBADA' : 'RECHAZADA';
    if (match[2] === 'aprobar') {
      const cuenta = {
        id: solicitud.id,
        username: solicitud.username,
        email: solicitud.email,
        cedula: solicitud.cedula,
        nombre_completo: solicitud.primer_nombre,
        password: solicitud.password,
      };
      estado.accounts.push(cuenta);
      estado.usuarios.push({
        id: cuenta.id,
        username: cuenta.username,
        email: cuenta.email,
        nombre_completo: cuenta.nombre_completo,
        activo: true,
        bloqueado: false,
        perfiles: [{ id: 'perfil-demo-admin', nombre_perfil: 'ADMIN' }],
      });
    }
    return responder(solicitud, `Solicitud demo ${solicitud.estado.toLowerCase()} localmente.`);
  }

  match = pathname.match(/^\/seguridad\/perfiles\/([^/]+)\/permisos$/);
  if (match) {
    const id = decodeURIComponent(match[1]);
    if (metodo === 'GET') return responder(estado.permisos[id] || { opcion_ids: [], metodo_ids: [] });
    if (metodo === 'PUT') {
      estado.permisos[id] = {
        opcion_ids: body.opcion_ids || [],
        metodo_ids: body.metodo_ids || [],
      };
      return responder(estado.permisos[id], 'Permisos demo guardados localmente.');
    }
  }

  match = pathname.match(/^\/seguridad\/usuarios\/([^/]+)\/(restablecer-clave|bloqueo)$/);
  if (match && metodo === 'POST') {
    const usuario = estado.usuarios.find((fila) => String(fila.id) === decodeURIComponent(match[1]));
    if (!usuario) return fallar('No se encontró el usuario demo.', 404, 'DEMO_NOT_FOUND');
    if (match[2] === 'bloqueo') usuario.bloqueado = Boolean(body.bloqueado);
    if (match[2] === 'restablecer-clave') usuario.debe_cambiar_clave = true;
    return responder(usuario, 'Usuario demo actualizado localmente.');
  }

  return null;
}

function manejarPrestamos(pathname, metodo, body, estado) {
  const match = pathname.match(/^\/(?:mis\/)?prestamos\/([^/]+)\/cuotas$/);
  if (match && metodo === 'GET') {
    return responder(estado.cuotasPrestamo.filter((cuota) => String(cuota.prestamo_id) === decodeURIComponent(match[1])));
  }

  const cuotaMatch = pathname.match(/^\/prestamos\/cuotas\/([^/]+)$/);
  if (cuotaMatch && (metodo === 'PATCH' || metodo === 'PUT')) {
    const cuota = estado.cuotasPrestamo.find((fila) => String(fila.id) === decodeURIComponent(cuotaMatch[1]));
    if (!cuota) return fallar('No se encontró la cuota demo.', 404, 'DEMO_NOT_FOUND');
    Object.assign(cuota, body);
    return responder(cuota, 'Cuota demo actualizada localmente.');
  }

  const aprobarMatch = pathname.match(/^\/prestamos\/([^/]+)\/aprobar$/);
  if (aprobarMatch && metodo === 'PATCH') {
    const prestamo = estado.prestamos.find((fila) => String(fila.id) === decodeURIComponent(aprobarMatch[1]));
    if (!prestamo) return fallar('No se encontró el préstamo demo.', 404, 'DEMO_NOT_FOUND');
    prestamo.estado = 'ACTIVO';
    return responder(prestamo, 'Préstamo demo aprobado localmente.');
  }

  return null;
}

async function manejarAutenticacion(pathname, metodo, body, estado, sesion) {
  if (pathname === '/auth/logout' && metodo === 'POST') return responder({ cerrada: true });
  if (pathname === '/auth/mi-perfil' && metodo === 'GET') {
    const persona = estado.personas.find((fila) => String(fila.id) === String(sesion?.usuario?.persona_id)) || null;
    return responder({
      usuario: { ...sesion?.usuario, ultimoAcceso: new Date().toISOString() },
      persona: persona ? {
        ...persona,
        primerNombre: persona.primer_nombre,
        segundoNombre: persona.segundo_nombre,
        primerApellido: persona.primer_apellido,
        segundoApellido: persona.segundo_apellido,
        telefono: persona.nro_tlf || persona.telefono,
      } : null,
      empresa: sesion?.empresa || null,
    });
  }
  if (pathname === '/auth/cambiar-clave' && metodo === 'POST') {
    if (!body.actual || !body.nueva) return fallar('Indica la contraseña actual y la nueva contraseña.');
    if (body.nueva.length < 8 || !/[A-Z]/.test(body.nueva) || !/\d/.test(body.nueva)) {
      return fallar('La nueva contraseña debe tener 8 caracteres, una mayúscula y un número.');
    }

    const usuarioId = String(sesion?.usuario?.id || '');
    const cuenta = estado.accounts.find((usuario) => String(usuario.id) === usuarioId);
    const esAdmin = usuarioId === 'usuario-demo-admin';
    const registroPassword = esAdmin ? estado.adminPasswordHash : cuenta?.password;
    const claveActualValida = registroPassword
      ? await coincideContraseña(body.actual, registroPassword)
      : esAdmin && body.actual === DEMO_LOCAL_CREDENTIALS.password;

    if (!claveActualValida) return fallar('La contraseña actual no coincide.');
    const salt = nuevoSalt();
    const password = { salt, hash: await hashContraseña(body.nueva, salt) };
    if (esAdmin) estado.adminPasswordHash = password;
    else if (cuenta) cuenta.password = password;
    else return fallar('No se encontró la cuenta demo para actualizar.');
    guardarEstado(estado);
    return responder({ sesion, cambiado: true }, 'Cambio de clave simulado localmente.');
  }
  if (pathname === '/mis/contrato' && metodo === 'GET') {
    const contrato = estado.contratos.find((fila) => fila.estado === 'VIGENTE');
    return responder(contrato ? presentarRegistro('contratos', contrato, estado) : null);
  }
  return null;
}

export async function ejecutarSolicitudDemoLocal(endpoint, opciones = {}, sesion = null) {
  try {
    const url = new URL(endpoint, globalThis.location?.origin || 'http://localhost');
    const pathname = decodeURI(url.pathname);
    const metodo = String(opciones.method || 'GET').toUpperCase();
    const body = leerBody(opciones);
    const estado = leerEstado();

    if (pathname.startsWith('/auth/') || pathname === '/mis/contrato') {
      const resultado = await manejarAutenticacion(pathname, metodo, body, estado, sesion);
      if (resultado) return resultado;
    }

    if (pathname.startsWith('/nomina/')) {
      const resultado = manejarNomina(pathname, metodo, body, estado);
      if (resultado) {
        if (metodo !== 'GET') guardarEstado(estado);
        return resultado;
      }
    }

    if (pathname.startsWith('/seguridad/')) {
      const resultado = manejarSeguridad(pathname, metodo, body, estado);
      if (resultado) {
        if (metodo !== 'GET') guardarEstado(estado);
        return resultado;
      }
    }

    if (pathname.startsWith('/prestamos/')) {
      const resultado = manejarPrestamos(pathname, metodo, estado);
      if (resultado) {
        if (metodo !== 'GET') guardarEstado(estado);
        return resultado;
      }
    }

    const coleccion = responderColeccion(pathname, metodo, url.searchParams, body, estado);
    if (coleccion) {
      if (metodo !== 'GET') guardarEstado(estado);
      return coleccion;
    }

    return fallar(`La ruta ${pathname} no está implementada para la demostración local.`, 404, 'DEMO_ROUTE_NOT_SUPPORTED');
  } catch (error) {
    return fallar(error?.message || 'No se pudo completar la operación demo local.', 500, 'DEMO_LOCAL_STORAGE_ERROR');
  }
}

export function reiniciarDemoLocal() {
  localStorage.removeItem(STORAGE_KEY);
  return leerEstado();
}
