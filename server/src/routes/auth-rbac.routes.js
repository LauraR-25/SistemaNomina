import { Router } from 'express';
import {
  getMiPerfil,
  getSesionActual,
  login,
  logout,
  postCambiarClave,
  refresh,
} from '../controllers/auth-rbac.controller.js';
import { verificarSesionFirmada } from '../middlewares/session-auth.middleware.js';

const router = Router();

router.post('/login', login);
router.post('/refresh', refresh);
router.post('/logout', logout);

router.get('/me', verificarSesionFirmada, getSesionActual);
router.post('/cambiar-clave', verificarSesionFirmada, postCambiarClave);
router.get('/mi-perfil', verificarSesionFirmada, getMiPerfil);

export default router;
