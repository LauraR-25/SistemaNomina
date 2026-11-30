import { Router } from 'express';
import authRbacRoutes from './auth-rbac.routes.js';
import catalogosTenantRoutes from './catalogos-tenant.routes.js';
import conceptosNovedadesLeyRoutes from './conceptos-novedades-ley.routes.js';
import nominaRecibosRoutes from './nomina-recibos.routes.js';
import prestamosRoutes from './prestamos.routes.js';
import { verificarSesionFirmada } from '../middlewares/session-auth.middleware.js';
import { requerirMetodoDeRuta } from '../middlewares/metodo-permission.middleware.js';
import seguridadRbacRoutes from './seguridad-rbac.routes.js';
import rrhhContratosRoutes from './rrhh-contratos.routes.js';
import misRoutes from './mis.routes.js';

const router = Router();

router.use('/auth', authRbacRoutes);
router.use(verificarSesionFirmada, requerirMetodoDeRuta);

router.use('/catalogos', catalogosTenantRoutes);
router.use('/conceptos', conceptosNovedadesLeyRoutes);
router.use('/nomina', nominaRecibosRoutes);
router.use('/prestamos', prestamosRoutes);
router.use('/rrhh', rrhhContratosRoutes);
router.use('/seguridad', seguridadRbacRoutes);
router.use('/mis', misRoutes);

export default router;