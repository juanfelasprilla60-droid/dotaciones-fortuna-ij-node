import { Router } from 'express';
import {
    createPqrs, listMyPqrs, listPqrs, getPqrs,
    updateMyPqrs, updatePqrsStatus, deleteMyPqrs, deletePqrs
} from '../controllers/pqrs.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { optionalAuth } from '../middlewares/optional-auth.middleware.js';

const router = Router();
const PQRS_STAFF = ['GERENTE_GENERAL', 'EMPLEADO'];

router.post('/', optionalAuth, createPqrs);

router.get('/my', authenticate, listMyPqrs);
router.patch('/my/:id', authenticate, updateMyPqrs);
router.delete('/my/:id', authenticate, deleteMyPqrs);

router.get('/', authenticate, authorize(...PQRS_STAFF), listPqrs);
router.get('/:id', authenticate, getPqrs);
router.patch('/:id', authenticate, authorize(...PQRS_STAFF), updatePqrsStatus);
router.delete('/:id', authenticate, authorize(...PQRS_STAFF), deletePqrs);

export default router;
