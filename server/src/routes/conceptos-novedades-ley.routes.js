import { Router } from 'express';
import {
  deleteAsignacion,
  deleteConcepto,
  getAsignacion,
  getAsignaciones,
  getConcepto,
  getConceptos,
  patchAsignacion,
  patchConcepto,
  patchDesactivarConcepto,
  patchTerminarAsignacion,
  postAsignacion,
  postConcepto,
} from '../controllers/conceptos-novedades-ley.controller.js';
import {
  deleteNovedad,
  deleteRegistroHoras,
  getNovedad,
  getNovedades,
  getRegistroHoras,
  getRegistrosHoras,
  patchEstadoNovedad,
  patchEstadoRegistroHoras,
  patchNovedad,
  patchRegistroHoras,
  postNovedad,
  postRegistroHoras,
} from '../controllers/novedades-horas.controller.js';
import {
  deleteAfiliacion,
  getAfiliaciones,
  getParametrosAporte,
  getTiposAporte,
  patchAfiliacion,
  patchParametroAporte,
  postAfiliacion,
  postParametroAporte,
} from '../controllers/aportes-ley.controller.js';

const router = Router();

router.get('/conceptos/asignaciones', getAsignaciones);
router.get('/conceptos/asignaciones/:id', getAsignacion);
router.post('/conceptos/asignaciones', postAsignacion);
router.patch('/conceptos/asignaciones/:id', patchAsignacion);
router.patch('/conceptos/asignaciones/:id/terminar', patchTerminarAsignacion);
router.delete('/conceptos/asignaciones/:id', deleteAsignacion);

router.get('/conceptos', getConceptos);
router.post('/conceptos', postConcepto);
router.get('/conceptos/:id', getConcepto);
router.patch('/conceptos/:id', patchConcepto);
router.patch('/conceptos/:id/desactivar', patchDesactivarConcepto);
router.delete('/conceptos/:id', deleteConcepto);

router.get('/novedades', getNovedades);
router.post('/novedades', postNovedad);
router.get('/novedades/:id', getNovedad);
router.patch('/novedades/:id', patchNovedad);
router.patch('/novedades/:id/estado', patchEstadoNovedad);
router.delete('/novedades/:id', deleteNovedad);

router.get('/horas', getRegistrosHoras);
router.post('/horas', postRegistroHoras);
router.get('/horas/:id', getRegistroHoras);
router.patch('/horas/:id', patchRegistroHoras);
router.patch('/horas/:id/estado', patchEstadoRegistroHoras);
router.delete('/horas/:id', deleteRegistroHoras);

router.get('/aportes/tipos', getTiposAporte);
router.get('/aportes/parametros', getParametrosAporte);
router.post('/aportes/parametros', postParametroAporte);
router.patch('/aportes/parametros/:id', patchParametroAporte);
router.get('/aportes/afiliaciones', getAfiliaciones);
router.post('/aportes/afiliaciones', postAfiliacion);
router.patch('/aportes/afiliaciones/:id', patchAfiliacion);
router.delete('/aportes/afiliaciones/:id', deleteAfiliacion);

export default router;
