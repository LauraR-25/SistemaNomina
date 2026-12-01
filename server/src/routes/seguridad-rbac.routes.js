import { Router } from 'express';
import {
  deletePerfil,
  getMetodos,
  getOpciones,
  getPerfiles,
  getPermisosPerfil,
  getUsuarios,
  getSolicitudesCuenta,
  patchAprobarSolicitudCuenta,
  patchEstadoUsuario,
  patchPerfil,
  patchUsuario,
  patchRechazarSolicitudCuenta,
  postBloqueoUsuario,
  postPerfil,
  postRestablecerClave,
  postUsuario,
  putPermisosPerfil,
} from '../controllers/seguridad-rbac.controller.js';

const router = Router();
router.get('/solicitudes-cuenta', getSolicitudesCuenta);
router.patch('/solicitudes-cuenta/:id/aprobar', patchAprobarSolicitudCuenta);
router.patch('/solicitudes-cuenta/:id/rechazar', patchRechazarSolicitudCuenta);
router.get('/usuarios', getUsuarios);
router.post('/usuarios', postUsuario);
router.patch('/usuarios/:id', patchUsuario);
router.patch('/usuarios/:id/estado', patchEstadoUsuario);
router.post('/usuarios/:id/restablecer-clave', postRestablecerClave);
router.post('/usuarios/:id/bloqueo', postBloqueoUsuario);
router.get('/perfiles', getPerfiles);
router.post('/perfiles', postPerfil);
router.patch('/perfiles/:id', patchPerfil);
router.delete('/perfiles/:id', deletePerfil);
router.get('/opciones', getOpciones);
router.get('/metodos', getMetodos);
router.get('/perfiles/:id/permisos', getPermisosPerfil);
router.put('/perfiles/:id/permisos', putPermisosPerfil);
export default router;
