import {
  actualizarPerfil,
  actualizarUsuario,
  cambiarBloqueoUsuario,
  cambiarEstadoUsuario,
  crearPerfil,
  crearUsuario,
  eliminarPerfil,
  guardarPermisosPerfil,
  listarMetodosSeguridad,
  listarOpcionesSeguridad,
  listarPerfiles,
  listarPermisosPerfil,
  listarUsuarios,
  restablecerClaveUsuario,
  validarPerfil,
  validarUsuario,
} from '../services/seguridad-rbac.service.js';
import {
  aprobarSolicitudCuenta,
  listarSolicitudesCuenta,
  rechazarSolicitudCuenta,
} from '../services/account-access.service.js';

function empresaSesion(req) { return req.headers['x-empresa-id'] || req.usuario?.empresa_id || null; }
function usuarioSesion(req) { return req.usuario?.id ?? null; }
function requerirEmpresa(req, res) { const empresaId = empresaSesion(req); if (!empresaId) { res.status(400).json({ ok:false, message:'Debes indicar la empresa de la sesión (x-empresa-id).' }); return null; } return empresaId; }
function bad(res, validacion) { return res.status(400).json({ ok:false, message:validacion.errores[0], errores:validacion.errores }); }

export async function getUsuarios(req,res,next) { try { const empresaId=requerirEmpresa(req,res); if(!empresaId)return; res.json({ok:true,data:await listarUsuarios(empresaId)}); } catch(err){next(err);} }
export async function postUsuario(req,res,next) { const v=validarUsuario(req.body); if(!v.valido)return bad(res,v); try { const empresaId=requerirEmpresa(req,res); if(!empresaId)return; const data=await crearUsuario(v.datos,empresaId); res.status(201).json({ok:true,message:'Usuario creado.',data}); } catch(err){next(err);} }
export async function patchUsuario(req,res,next) { const v=validarUsuario(req.body); if(!v.valido)return bad(res,v); try { const empresaId=requerirEmpresa(req,res); if(!empresaId)return; const data=await actualizarUsuario(req.params.id,v.datos,empresaId,usuarioSesion(req)); res.json({ok:true,message:'Usuario actualizado.',data}); } catch(err){next(err);} }
export async function patchEstadoUsuario(req,res,next) { try { const empresaId=requerirEmpresa(req,res); if(!empresaId)return; const activo=req.body?.activo===true; const data=await cambiarEstadoUsuario(req.params.id,activo,empresaId,usuarioSesion(req)); res.json({ok:true,message:activo?'Usuario activado.':'Usuario desactivado.',data}); } catch(err){next(err);} }
export async function postRestablecerClave(req,res,next) { try { const empresaId=requerirEmpresa(req,res); if(!empresaId)return; const data=await restablecerClaveUsuario(req.params.id,empresaId); res.json({ok:true,message:'Clave restablecida. Entrega la clave temporal al usuario.',data}); } catch(err){next(err);} }
export async function postBloqueoUsuario(req,res,next) { try { const empresaId=requerirEmpresa(req,res); if(!empresaId)return; const bloqueado=req.body?.bloqueado===true; const data=await cambiarBloqueoUsuario(req.params.id,bloqueado,empresaId); res.json({ok:true,message:bloqueado?'Usuario bloqueado.':'Usuario desbloqueado.',data}); } catch(err){next(err);} }

export async function getPerfiles(req,res,next) { try { const empresaId=requerirEmpresa(req,res); if(!empresaId)return; res.json({ok:true,data:await listarPerfiles(empresaId)}); } catch(err){next(err);} }
export async function postPerfil(req,res,next) { const v=validarPerfil(req.body); if(!v.valido)return bad(res,v); try { const empresaId=requerirEmpresa(req,res); if(!empresaId)return; const data=await crearPerfil(v.datos,empresaId); res.status(201).json({ok:true,message:'Perfil creado.',data}); } catch(err){next(err);} }
export async function patchPerfil(req,res,next) { const v=validarPerfil(req.body); if(!v.valido)return bad(res,v); try { const empresaId=requerirEmpresa(req,res); if(!empresaId)return; const data=await actualizarPerfil(req.params.id,v.datos,empresaId); res.json({ok:true,message:'Perfil actualizado.',data}); } catch(err){next(err);} }
export async function deletePerfil(req,res,next) { try { const empresaId=requerirEmpresa(req,res); if(!empresaId)return; const data=await eliminarPerfil(req.params.id,empresaId,usuarioSesion(req)); res.json({ok:true,message:'Perfil eliminado.',data}); } catch(err){next(err);} }

export async function getOpciones(req,res,next) { try { res.json({ok:true,data:await listarOpcionesSeguridad()}); } catch(err){next(err);} }
export async function getMetodos(req,res,next) { try { res.json({ok:true,data:await listarMetodosSeguridad()}); } catch(err){next(err);} }
export async function getPermisosPerfil(req,res,next) { try { const empresaId=requerirEmpresa(req,res); if(!empresaId)return; res.json({ok:true,data:await listarPermisosPerfil(req.params.id,empresaId)}); } catch(err){next(err);} }
export async function putPermisosPerfil(req,res,next) { try { const empresaId=requerirEmpresa(req,res); if(!empresaId)return; const opcionIds=Array.isArray(req.body?.opcion_ids)?req.body.opcion_ids:(Array.isArray(req.body?.opciones)?req.body.opciones:[]); const metodoIds=Array.isArray(req.body?.metodo_ids)?req.body.metodo_ids:undefined; const data=await guardarPermisosPerfil(req.params.id,opcionIds,empresaId,usuarioSesion(req),metodoIds); res.json({ok:true,message:'Permisos actualizados.',data}); } catch(err){next(err);} }

export async function getSolicitudesCuenta(req, res, next) {
  try {
    const empresaId = requerirEmpresa(req, res);
    if (!empresaId) return;
    const data = await listarSolicitudesCuenta(empresaId);
    return res.json({ ok: true, data });
  } catch (err) {
    next(err);
  }
}

export async function patchAprobarSolicitudCuenta(req, res, next) {
  try {
    const empresaId = requerirEmpresa(req, res);
    if (!empresaId) return;
    const data = await aprobarSolicitudCuenta(
      req.params.id,
      empresaId,
      usuarioSesion(req)
    );
    return res.json({ ok: true, message: 'Solicitud aprobada y usuario creado.', data });
  } catch (err) {
    next(err);
  }
}

export async function patchRechazarSolicitudCuenta(req, res, next) {
  try {
    const empresaId = requerirEmpresa(req, res);
    if (!empresaId) return;
    const data = await rechazarSolicitudCuenta(
      req.params.id,
      empresaId,
      usuarioSesion(req)
    );
    return res.json({ ok: true, message: 'Solicitud rechazada.', data });
  } catch (err) {
    next(err);
  }
}
