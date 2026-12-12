import { Router } from 'express';
import {
    listSuppliers, getSupplier, createSupplier, updateSupplier,
    restoreSupplier, deleteSupplier
} from '../controllers/suppliers.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();
const MANAGERS = ['GERENTE_GENERAL', 'ADMIN_INVENTARIO'];

router.use(authenticate, authorize(...MANAGERS));

router.get('/', listSuppliers);
router.get('/:id', getSupplier);
router.post('/', createSupplier);
router.put('/:id', updateSupplier);
router.patch('/:id/restore', restoreSupplier);
router.delete('/:id', deleteSupplier);

export default router;
