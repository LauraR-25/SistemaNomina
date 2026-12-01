import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  getMiPerfil,
  getSesionActual,
  login,
  logout,
  postCambiarClave,
  postRestablecimientoClave,
  postSolicitudCuenta,
  postSolicitudRestablecimiento,
  postVerificacionCorreoCuenta,
  refresh,
} from '../controllers/auth-rbac.controller.js';
import { verificarSesionFirmada } from '../middlewares/session-auth.middleware.js';

const router = Router();
const limitarSolicitudes = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    message: 'Demasiadas solicitudes. Inténtalo de nuevo más tarde.',
  },
});
const limitarRestablecimientos = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    message: 'Demasiadas solicitudes. Inténtalo de nuevo más tarde.',
  },
});

router.post('/login', login);
router.post('/solicitar-restablecimiento', limitarRestablecimientos, postSolicitudRestablecimiento);
router.post('/restablecer-clave', limitarRestablecimientos, postRestablecimientoClave);
router.post('/solicitar-cuenta', limitarSolicitudes, postSolicitudCuenta);
router.post('/verificar-cuenta', limitarSolicitudes, postVerificacionCorreoCuenta);
router.post('/refresh', refresh);
router.post('/logout', logout);

router.get('/me', verificarSesionFirmada, getSesionActual);
router.post('/cambiar-clave', verificarSesionFirmada, postCambiarClave);
router.get('/mi-perfil', verificarSesionFirmada, getMiPerfil);

export default router;
