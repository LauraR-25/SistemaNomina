import { Router } from 'express';
import {
  deletePerfil,
  getOpciones,
  getPerfiles,
  getPermisosPerfil,
  getUsuarios,
  patchEstadoUsuario,
  patchPerfil,
  patchUsuario,
  postBloqueoUsuario,
  postPerfil,
  postRestablecerClave,
  postUsuario,
  putPermisosPerfil,
} from '../controllers/seguridad-rbac.controller.js';

const router = Router();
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
router.get('/perfiles/:id/permisos', getPermisosPerfil);
router.put('/perfiles/:id/permisos', putPermisosPerfil);
export default router;
