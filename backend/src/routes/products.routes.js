import { Router } from 'express';
import {
    listProducts, getProduct, createProduct, updateProduct,
    restoreProduct, deleteProduct
} from '../controllers/products.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { optionalAuth } from '../middlewares/optional-auth.middleware.js';

const router = Router();
const MANAGERS = ['GERENTE_GENERAL', 'ADMIN_INVENTARIO'];

router.get('/', optionalAuth, listProducts);
router.get('/:id', optionalAuth, getProduct);

router.post('/', authenticate, authorize(...MANAGERS), createProduct);
router.put('/:id', authenticate, authorize(...MANAGERS), updateProduct);
router.patch('/:id/restore', authenticate, authorize(...MANAGERS), restoreProduct);
router.delete('/:id', authenticate, authorize(...MANAGERS), deleteProduct);

export default router;
