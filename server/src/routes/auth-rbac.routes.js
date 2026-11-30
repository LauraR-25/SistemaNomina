import { Router } from 'express';
import { getSesionActual, login } from '../controllers/auth-rbac.controller.js';
import { verificarSesionFirmada } from '../middlewares/session-auth.middleware.js';

const router = Router();

router.post('/login', login);
router.get('/me', verificarSesionFirmada, getSesionActual);

export default router;
