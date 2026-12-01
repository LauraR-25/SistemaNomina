import { Router } from 'express';
import {
  getMiContrato,
  getMiCuentaBancaria,
  getMisPerfil,
  getMiPrestamo,
  getMiRecibo,
  getMisAfiliaciones,
  getMisCuentasBancarias,
  getMisCuotas,
  getMisPrestamos,
  getMisRecibos,
} from '../controllers/mis.controller.js';

const router = Router();

router.get('/perfil', getMisPerfil);
router.get('/contrato', getMiContrato);
router.get('/recibos', getMisRecibos);
router.get('/recibos/:id', getMiRecibo);
router.get('/prestamos', getMisPrestamos);
router.get('/prestamos/:id', getMiPrestamo);
router.get('/prestamos/:id/cuotas', getMisCuotas);
router.get('/cuentas-bancarias', getMisCuentasBancarias);
router.get('/cuentas-bancarias/:id', getMiCuentaBancaria);
router.get('/afiliaciones', getMisAfiliaciones);

export default router;
