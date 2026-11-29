import { Router } from 'express';
import {
  getCuotas,
  getPrestamo,
  getPrestamos,
  patchCuota,
  patchPrestamo,
  postPrestamo,
} from '../controllers/prestamos.controller.js';

const router = Router();

router.get('/', getPrestamos);
router.get('/:id', getPrestamo);
router.post('/', postPrestamo);
router.patch('/:id', patchPrestamo);
router.get('/:id/cuotas', getCuotas);
router.patch('/cuotas/:id', patchCuota);

export default router;
