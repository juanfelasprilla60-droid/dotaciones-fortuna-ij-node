import { Router } from 'express';
import {
    listMovements, registerEntry, registerExit, registerAdjustment
} from '../controllers/inventory.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();
const STAFF = ['GERENTE_GENERAL', 'ADMIN_INVENTARIO', 'EMPLEADO'];
const MANAGERS = ['GERENTE_GENERAL', 'ADMIN_INVENTARIO'];

router.use(authenticate);

router.get('/movements', authorize(...STAFF), listMovements);
router.post('/movements/entry', authorize(...MANAGERS), registerEntry);
router.post('/movements/exit', authorize(...MANAGERS), registerExit);
router.post('/movements/adjustment', authorize(...MANAGERS), registerAdjustment);

export default router;
