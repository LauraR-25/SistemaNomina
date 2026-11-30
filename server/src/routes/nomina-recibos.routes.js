import { Router } from 'express';
import {
  deleteDescartarPrenomina,
  deletePeriodoNomina,
  getDashboardNomina,
  getPeriodosNomina,
  getPrenomina,
  getRecibo,
  getRecibos,
  patchAprobarPrenomina,
  patchEstadoPeriodoNomina,
  patchPagarRecibo,
  patchPeriodoNomina,
  postCalcularPrenomina,
  postPeriodoNomina,
  postProcesarNomina,
  postRecalcularPrenomina,
} from '../controllers/nomina-recibos.controller.js';

const router = Router();

router.get('/periodos', getPeriodosNomina);
router.post('/periodos', postPeriodoNomina);
router.patch('/periodos/:periodoId', patchPeriodoNomina);
router.patch('/periodos/:periodoId/estado', patchEstadoPeriodoNomina);
router.delete('/periodos/:periodoId', deletePeriodoNomina);
router.post('/periodos/:periodoId/procesar', postProcesarNomina);

router.get('/prenomina/:periodoId', getPrenomina);
router.post('/prenomina/:periodoId/calcular', postCalcularPrenomina);
router.post('/prenomina/:periodoId/recalcular', postRecalcularPrenomina);
router.patch('/prenomina/:periodoId/aprobar', patchAprobarPrenomina);
router.delete('/prenomina/:periodoId', deleteDescartarPrenomina);
router.post('/prenomina/:periodoId/procesar', postProcesarNomina);

router.get('/dashboard', getDashboardNomina);
router.get('/recibos', getRecibos);
router.get('/recibos/:reciboId', getRecibo);
router.patch('/recibos/:reciboId/pagar', patchPagarRecibo);

export default router;
