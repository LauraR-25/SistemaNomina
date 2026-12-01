import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { pool, withTransaction } from '../config/db.js';
import { revocarSesionesUsuario } from './refresh-token.service.js';
import { recargarMapaPermisosMetodos } from '../middlewares/metodo-permission.middleware.js';

function fallar(status, mensaje) { const error = new Error(mensaje); error.status = status; return error; }
function texto(valor, longitud = 200) { if (valor == null) return null; return String(valor).trim().slice(0, longitud) || null; }

function generarClaveTemporal() {
  const mayusculas = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const minusculas = 'abcdefghijkmnpqrstuvwxyz';
  const numeros = '23456789';
  const todos = `${mayusculas}${minusculas}${numeros}`;
  const elegir = (conjunto) => conjunto[crypto.randomInt(conjunto.length)];
  const caracteres = [
    elegir(mayusculas),
    elegir(minusculas),
    elegir(numeros),
  ];
  while (caracteres.length < 12) caracteres.push(elegir(todos));
  for (let i = caracteres.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [caracteres[i], caracteres[j]] = [caracteres[j], caracteres[i]];
  }
  return caracteres.join('');
}

export function validarUsuario(body = {}, actual = null) {
  const errores = [];
  const username = texto(body.username, 60);
  const personaId = texto(body.persona_id ?? body.personaId, 36);
  const perfiles = Array.isArray(body.perfiles)
    ? [...new Set(body.perfiles.map((item) => Number(item?.id ?? item?.perfil_id ?? item)).filter(Number.isInteger))]
    : [];
  const activo = body.activo === undefined ? (actual?.activo ?? true) : Boolean(body.activo);
  const debeCambiarClave = body.debe_cambiar_clave === undefined ? (actual?.debe_cambiar_clave ?? true) : Boolean(body.debe_cambiar_clave);
  const password = texto(body.password, 72);
  if (!username) errores.push('El nombre de usuario es obligatorio.');
  if (!actual && !password) errores.push('La contraseña inicial es obligatoria.');
  if (password && password.length < 8) errores.push('La contraseña debe tener al menos 8 caracteres.');
  return { valido: errores.length === 0, errores, datos: { username, personaId, perfiles, activo, debeCambiarClave, password } };
}

export function validarPerfil(body = {}) {
  const errores = [];
  const nombrePerfil = texto(body.nombre_perfil ?? body.nombrePerfil, 50);
  const descripcion = texto(body.descripcion, 200);
  const activo = body.activo === undefined ? true : Boolean(body.activo);
  if (!nombrePerfil) errores.push('El nombre del perfil es obligatorio.');
  return { valido: errores.length === 0, errores, datos: { nombrePerfil, descripcion, activo } };
}

export async function listarUsuarios(empresaId, cliente = pool) {
  if (!empresaId) throw fallar(400, 'Debes indicar la empresa de la sesión (x-empresa-id).');
  const res = await cliente.query(`SELECT u.*, p.cedula, p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido,
    COALESCE(json_agg(json_build_object('id', pf.id, 'nombre_perfil', pf.nombre_perfil) ORDER BY pf.nombre_perfil)
      FILTER (WHERE pf.id IS NOT NULL), '[]'::json) AS perfiles
    FROM usuario u LEFT JOIN persona p ON p.id = u.persona_id
    LEFT JOIN usuario_perfil up ON up.usuario_id = u.id LEFT JOIN perfil pf ON pf.id = up.perfil_id
    WHERE u.empresa_id = $1 GROUP BY u.id, p.cedula, p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido
    ORDER BY u.username`, [empresaId]);
  return res.rows.map((row) => ({ ...row, persona: { id: row.persona_id, cedula: row.cedula, primer_nombre: row.primer_nombre, segundo_nombre: row.segundo_nombre, primer_apellido: row.primer_apellido, segundo_apellido: row.segundo_apellido } }));
}

export async function obtenerUsuario(id, empresaId, cliente = pool) {
  const usuarios = await listarUsuarios(empresaId, cliente);
  return usuarios.find((usuario) => String(usuario.id) === String(id)) ?? null;
}

export async function crearUsuario(datos, empresaId) {
  if (!empresaId) throw fallar(400, 'Debes indicar la empresa de la sesión (x-empresa-id).');
  if (!datos.personaId) throw fallar(400, 'Debes asociar una persona existente para crear el usuario.');
  return withTransaction(async (client) => {
    if (datos.personaId) {
      const persona = await client.query('SELECT id FROM persona WHERE id = $1 AND empresa_id = $2', [datos.personaId, empresaId]);
      if (!persona.rows[0]) throw fallar(400, 'La persona indicada no pertenece a la empresa.');
      const usuarioExistente = await client.query('SELECT id FROM usuario WHERE empresa_id = $1 AND persona_id = $2 LIMIT 1', [empresaId, datos.personaId]);
      if (usuarioExistente.rows[0]) throw fallar(409, 'La persona ya tiene un usuario asignado en esta empresa.');
    }
    for (const perfilId of datos.perfiles) {
      const perfil = await client.query('SELECT id FROM perfil WHERE id = $1 AND empresa_id = $2 AND activo = TRUE', [perfilId, empresaId]);
      if (!perfil.rows[0]) throw fallar(400, 'Uno de los perfiles indicados no existe o está inactivo.');
    }
    const hash = await bcrypt.hash(datos.password, 10);
    // A3: un usuario recién creado siempre debe cambiar la clave en el primer inicio.
    const usuario = await client.query(`INSERT INTO usuario (empresa_id, persona_id, username, password_hash, activo, debe_cambiar_clave, intentos_fallidos)
      VALUES ($1,$2,$3,$4,$5,TRUE,0) RETURNING id`, [empresaId, datos.personaId, datos.username, hash, datos.activo]);
    for (const perfilId of datos.perfiles) {
      await client.query('INSERT INTO usuario_perfil (usuario_id, perfil_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [usuario.rows[0].id, perfilId]);
    }
    return obtenerUsuario(usuario.rows[0].id, empresaId, client);
  });
}

async function perfilesUsuario(client, usuarioId) {
  const res = await client.query(`SELECT pf.id, pf.nombre_perfil FROM usuario_perfil up INNER JOIN perfil pf ON pf.id = up.perfil_id WHERE up.usuario_id = $1`, [usuarioId]);
  return res.rows;
}

async function perfilTieneSeguridad(client, perfilId) {
  const res = await client.query(`SELECT EXISTS(SELECT 1 FROM permiso_opcion po INNER JOIN opcion o ON o.id = po.opcion_id WHERE po.perfil_id = $1 AND o.nombre = 'SEGURIDAD') AS existe`, [perfilId]);
  return Boolean(res.rows[0]?.existe);
}

async function usuarioEsSuperusuario(client, usuarioId) {
  const res = await client.query(
    `SELECT EXISTS(
       SELECT 1
       FROM usuario_perfil up
       INNER JOIN perfil pf ON pf.id = up.perfil_id AND pf.activo = TRUE
       INNER JOIN permiso_opcion po ON po.perfil_id = pf.id
       INNER JOIN opcion o ON o.id = po.opcion_id AND o.nombre = 'SEGURIDAD'
       WHERE up.usuario_id = $1
     ) AS existe`,
    [usuarioId]
  );
  return Boolean(res.rows[0]?.existe);
}

async function contarSuperusuariosActivos(client, empresaId, excluirUsuarioId = null) {
  const res = await client.query(
    `SELECT COUNT(DISTINCT u.id) AS total
     FROM usuario u
     INNER JOIN usuario_perfil up ON up.usuario_id = u.id
     INNER JOIN perfil pf ON pf.id = up.perfil_id AND pf.activo = TRUE
     INNER JOIN permiso_opcion po ON po.perfil_id = pf.id
     INNER JOIN opcion o ON o.id = po.opcion_id AND o.nombre = 'SEGURIDAD'
     WHERE u.empresa_id = $1
       AND u.activo = TRUE
       AND ($2::uuid IS NULL OR u.id <> $2::uuid)`,
    [empresaId, excluirUsuarioId]
  );
  return Number(res.rows[0]?.total || 0);
}

export async function actualizarUsuario(id, datos, empresaId, usuarioActualId) {
  if (!empresaId) throw fallar(400, 'Debes indicar la empresa de la sesión (x-empresa-id).');
  return withTransaction(async (client) => {
    const actual = await client.query('SELECT * FROM usuario WHERE id = $1 AND empresa_id = $2', [id, empresaId]);
    if (!actual.rows[0]) throw fallar(404, 'El usuario no fue encontrado.');
    if (datos.personaId) {
      const persona = await client.query('SELECT id FROM persona WHERE id = $1 AND empresa_id = $2', [datos.personaId, empresaId]);
      if (!persona.rows[0]) throw fallar(400, 'La persona indicada no pertenece a la empresa.');
      const conflicto = await client.query('SELECT id FROM usuario WHERE empresa_id = $1 AND persona_id = $2 AND id <> $3 LIMIT 1', [empresaId, datos.personaId, id]);
      if (conflicto.rows[0]) throw fallar(409, 'La persona ya tiene otro usuario asignado en esta empresa.');
    }

    const eraSuperusuario = await usuarioEsSuperusuario(client, id);
    const esPropio = String(usuarioActualId) === String(id);
    const propios = esPropio ? await perfilesUsuario(client, usuarioActualId) : [];
    let conservaSeguridad = false;
    for (const perfilId of datos.perfiles) {
      if (await perfilTieneSeguridad(client, perfilId)) conservaSeguridad = true;
    }

    if (esPropio && propios.some((perfil) => perfil.nombre_perfil === 'ADMIN') && !conservaSeguridad) {
      throw fallar(409, 'No puedes quitarte tus propios permisos de seguridad o administración.');
    }

    if (esPropio && !datos.activo) {
      throw fallar(409, 'No puedes desactivar tu propio usuario.');
    }

    if (eraSuperusuario && (!conservaSeguridad || !datos.activo)) {
      const otros = await contarSuperusuariosActivos(client, empresaId, id);
      if (otros < 1) throw fallar(409, 'No puedes dejar el sistema sin un Superusuario activo.');
    }

    for (const perfilId of datos.perfiles) {
      const perfil = await client.query('SELECT id FROM perfil WHERE id = $1 AND empresa_id = $2 AND activo = TRUE', [perfilId, empresaId]);
      if (!perfil.rows[0]) throw fallar(400, 'Uno de los perfiles indicados no existe o está inactivo.');
    }
    const hash = datos.password ? await bcrypt.hash(datos.password, 10) : null;
    await client.query(`UPDATE usuario SET username=$1, persona_id=$2, activo=$3, debe_cambiar_clave=$4, password_hash=COALESCE($5,password_hash), updated_at=now()
      WHERE id=$6 AND empresa_id=$7`, [datos.username, datos.personaId, datos.activo, datos.debeCambiarClave, hash, id, empresaId]);
    await client.query('DELETE FROM usuario_perfil WHERE usuario_id=$1', [id]);
    for (const perfilId of datos.perfiles) await client.query('INSERT INTO usuario_perfil (usuario_id, perfil_id) VALUES ($1,$2)', [id, perfilId]);
    if (hash || !datos.activo) await revocarSesionesUsuario(id, client);
    return obtenerUsuario(id, empresaId, client);
  });
}

export async function cambiarEstadoUsuario(id, activo, empresaId, usuarioActualId) {
  if (String(usuarioActualId) === String(id) && !activo) throw fallar(409, 'No puedes desactivar tu propio usuario.');
  return withTransaction(async (client) => {
    const actual = await client.query('SELECT id, activo FROM usuario WHERE id = $1 AND empresa_id = $2', [id, empresaId]);
    if (!actual.rows[0]) throw fallar(404, 'El usuario no fue encontrado.');

    if (!activo && actual.rows[0].activo && (await usuarioEsSuperusuario(client, id))) {
      const otros = await contarSuperusuariosActivos(client, empresaId, id);
      if (otros < 1) throw fallar(409, 'No puedes dejar el sistema sin un Superusuario activo.');
    }

    const res = await client.query(
      'UPDATE usuario SET activo=$1, updated_at=now() WHERE id=$2 AND empresa_id=$3 RETURNING id,activo',
      [activo, id, empresaId]
    );
    if (!activo) await revocarSesionesUsuario(id, client);
    return res.rows[0];
  });
}

export async function restablecerClaveUsuario(id, empresaId) {
  if (!empresaId) throw fallar(400, 'Debes indicar la empresa de la sesión (x-empresa-id).');
  return withTransaction(async (client) => {
    const usuario = await client.query('SELECT id, username FROM usuario WHERE id = $1 AND empresa_id = $2', [id, empresaId]);
    if (!usuario.rows[0]) throw fallar(404, 'El usuario no fue encontrado.');

    const claveTemporal = generarClaveTemporal();
    const hash = await bcrypt.hash(claveTemporal, 10);

    await client.query(
      `UPDATE usuario
       SET password_hash = $1,
           debe_cambiar_clave = TRUE,
           intentos_fallidos = 0,
           bloqueado_hasta = NULL,
           updated_at = now()
       WHERE id = $2 AND empresa_id = $3`,
      [hash, id, empresaId]
    );

    await revocarSesionesUsuario(id, client);

    return {
      id: usuario.rows[0].id,
      username: usuario.rows[0].username,
      clave_temporal: claveTemporal,
    };
  });
}

export async function cambiarBloqueoUsuario(id, bloqueado, empresaId) {
  if (!empresaId) throw fallar(400, 'Debes indicar la empresa de la sesión (x-empresa-id).');
  return withTransaction(async (client) => {
    const usuario = await client.query('SELECT id FROM usuario WHERE id = $1 AND empresa_id = $2', [id, empresaId]);
    if (!usuario.rows[0]) throw fallar(404, 'El usuario no fue encontrado.');

    const res = await client.query(
      `UPDATE usuario
       SET bloqueado_hasta = CASE WHEN $1 THEN now() + interval '100 years' ELSE NULL END,
           intentos_fallidos = CASE WHEN $1 THEN intentos_fallidos ELSE 0 END,
           updated_at = now()
       WHERE id = $2 AND empresa_id = $3
       RETURNING id, bloqueado_hasta`,
      [bloqueado, id, empresaId]
    );

    if (bloqueado) await revocarSesionesUsuario(id, client);
    return res.rows[0];
  });
}

export async function listarPerfiles(empresaId) {
  if (!empresaId) throw fallar(400, 'Debes indicar la empresa de la sesión (x-empresa-id).');
  const res = await pool.query('SELECT * FROM perfil WHERE empresa_id=$1 ORDER BY nombre_perfil', [empresaId]);
  return res.rows;
}
export async function crearPerfil(datos, empresaId) {
  const res = await pool.query(`INSERT INTO perfil (empresa_id,nombre_perfil,descripcion,activo) VALUES ($1,$2,$3,$4)
    RETURNING id,empresa_id,nombre_perfil,descripcion,activo`, [empresaId, datos.nombrePerfil, datos.descripcion, datos.activo]);
  return res.rows[0];
}
export async function actualizarPerfil(id, datos, empresaId) {
  const res = await pool.query(`UPDATE perfil SET nombre_perfil=$1,descripcion=$2,activo=$3 WHERE id=$4 AND empresa_id=$5
    RETURNING id,empresa_id,nombre_perfil,descripcion,activo`, [datos.nombrePerfil, datos.descripcion, datos.activo, id, empresaId]);
  if (!res.rows[0]) throw fallar(404, 'El perfil no fue encontrado.');
  return res.rows[0];
}
export async function eliminarPerfil(id, empresaId, usuarioActualId) {
  return withTransaction(async (client) => {
    const perfil = await client.query('SELECT * FROM perfil WHERE id=$1 AND empresa_id=$2', [id, empresaId]);
    if (!perfil.rows[0]) throw fallar(404, 'El perfil no fue encontrado.');
    const asignado = await client.query('SELECT usuario_id FROM usuario_perfil WHERE perfil_id=$1', [id]);
    if (asignado.rows.some((row) => String(row.usuario_id) === String(usuarioActualId))) throw fallar(409, 'No puedes eliminar el perfil asignado a tu propio usuario.');
    if (asignado.rows.length > 0) throw fallar(409, 'El perfil está asignado a usuarios y no puede eliminarse.');
    await client.query('DELETE FROM permiso_opcion WHERE perfil_id=$1', [id]);
    await client.query('DELETE FROM perfil WHERE id=$1 AND empresa_id=$2', [id, empresaId]);
    return perfil.rows[0];
  });
}

export async function listarOpcionesSeguridad() {
  const res = await pool.query(`SELECT o.id,o.nombre,o.descripcion,o.orden,s.nombre AS subsistema FROM opcion o
    INNER JOIN subsistema s ON s.id=o.subsistema_id WHERE o.activo=TRUE AND s.activo=TRUE ORDER BY s.nombre,o.orden,o.nombre`);
  return res.rows;
}
export async function listarMetodosSeguridad() {
  const res = await pool.query(`SELECT m.id,s.nombre AS subsistema,c.nombre AS clase,m.nombre AS metodo
    FROM metodo m
    INNER JOIN clase c ON c.id=m.clase_id AND c.activo=TRUE
    INNER JOIN subsistema s ON s.id=c.subsistema_id AND s.activo=TRUE
    WHERE m.activo=TRUE
    ORDER BY s.nombre,c.nombre,m.nombre`);
  return res.rows.map((fila) => ({ ...fila, id: Number(fila.id) }));
}
export async function listarPermisosPerfil(perfilId, empresaId) {
  const perfil = await pool.query('SELECT id,nombre_perfil FROM perfil WHERE id=$1 AND empresa_id=$2', [perfilId, empresaId]);
  if (!perfil.rows[0]) throw fallar(404, 'El perfil no fue encontrado.');
  const [opciones, metodos] = await Promise.all([
    pool.query(`SELECT o.id FROM permiso_opcion po INNER JOIN opcion o ON o.id=po.opcion_id WHERE po.perfil_id=$1 AND o.activo=TRUE`, [perfilId]),
    pool.query('SELECT m.id FROM permiso_metodo pm INNER JOIN metodo m ON m.id=pm.metodo_id WHERE pm.perfil_id=$1 AND m.activo=TRUE', [perfilId]),
  ]);
  return {
    perfil: perfil.rows[0],
    opcion_ids: opciones.rows.map((row) => Number(row.id)),
    metodo_ids: metodos.rows.map((row) => Number(row.id)),
  };
}
export async function guardarPermisosPerfil(perfilId, opcionIds, empresaId, usuarioActualId, metodoIds = undefined) {
  const resultado = await withTransaction(async (client) => {
    const perfil = await client.query('SELECT id,nombre_perfil FROM perfil WHERE id=$1 AND empresa_id=$2', [perfilId, empresaId]);
    if (!perfil.rows[0]) throw fallar(404, 'El perfil no fue encontrado.');
    const ids = [...new Set(opcionIds.map(Number).filter(Number.isInteger))];
    let opciones = [];
    if (ids.length) {
      const res = await client.query('SELECT id,nombre FROM opcion WHERE id=ANY($1::int[]) AND activo=TRUE', [ids]);
      if (res.rows.length !== ids.length) throw fallar(400, 'Una o más opciones no existen o están inactivas.');
      opciones = res.rows;
    }
    const asignado = await client.query('SELECT EXISTS(SELECT 1 FROM usuario_perfil WHERE usuario_id=$1 AND perfil_id=$2) AS existe', [usuarioActualId, perfilId]);
    if (asignado.rows[0]?.existe && !opciones.some((opcion) => opcion.nombre === 'SEGURIDAD')) throw fallar(409, 'No puedes quitarte tus propios permisos de seguridad o administración.');
    await client.query('DELETE FROM permiso_opcion WHERE perfil_id=$1', [perfilId]);
    for (const opcionId of ids) await client.query('INSERT INTO permiso_opcion (perfil_id,opcion_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [perfilId, opcionId]);

    if (metodoIds !== undefined) {
      if (!Array.isArray(metodoIds)) {
        throw fallar(400, 'La lista de métodos debe ser un arreglo.');
      }
      const idsNormalizados = metodoIds.map(Number);
      if (idsNormalizados.some((id) => !Number.isInteger(id) || id < 1)) {
        throw fallar(400, 'La lista de métodos contiene identificadores inválidos.');
      }
      const idsMetodos = [...new Set(idsNormalizados)];
      if (idsMetodos.length) {
        const validos = await client.query(
          `SELECT m.id
           FROM metodo m
           INNER JOIN clase c ON c.id = m.clase_id AND c.activo = TRUE
           INNER JOIN subsistema s ON s.id = c.subsistema_id AND s.activo = TRUE
           WHERE m.id = ANY($1::int[]) AND m.activo = TRUE`,
          [idsMetodos]
        );
        if (validos.rows.length !== idsMetodos.length) {
          throw fallar(400, 'Uno o más métodos no existen o están inactivos.');
        }
      }

      await client.query('DELETE FROM permiso_metodo WHERE perfil_id=$1', [perfilId]);
      for (const metodoId of idsMetodos) {
        await client.query(
          'INSERT INTO permiso_metodo (perfil_id,metodo_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
          [perfilId, metodoId]
        );
      }
    }

    const result = await client.query(`SELECT o.id FROM permiso_opcion po INNER JOIN opcion o ON o.id=po.opcion_id WHERE po.perfil_id=$1 AND o.activo=TRUE`, [perfilId]);
    const metodosResult = await client.query('SELECT metodo_id AS id FROM permiso_metodo WHERE perfil_id=$1', [perfilId]);
    return {
      perfil: perfil.rows[0],
      opcion_ids: result.rows.map((row) => Number(row.id)),
      metodo_ids: metodosResult.rows.map((row) => Number(row.id)),
    };
  });
  await recargarMapaPermisosMetodos();
  return resultado;
}
