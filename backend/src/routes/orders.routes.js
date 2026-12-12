import { Router } from 'express';
import {
    createOrder, listMyOrders, listOrders, getOrder, updateOrderStatus, cancelOrder
} from '../controllers/orders.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/my', listMyOrders);
router.get('/', listOrders);
router.get('/:id', getOrder);
router.post('/', createOrder);
router.patch('/:id/status', updateOrderStatus);
router.patch('/:id/cancel', cancelOrder);

export default router;
